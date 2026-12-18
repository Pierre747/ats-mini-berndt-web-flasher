import { describe, expect, it, vi } from "vitest";
import { handleFlashCount, increment, knownImagesFromCatalog, type CounterStore, type CounterValue } from "../../server/flash-count";
import { catalog } from "../../src/firmware/catalog";
import { reportVerifiedInstall, warmUpCounter } from "../../src/ui/counter";

const NO_BLE_SHA = "7c030d59130c7e09107bb736eb5756b038799a1bd453173ca62c8dc5c8d18906";

/** In-memory store with etags, able to simulate a concurrent writer. */
function memoryStore(initial: CounterValue | null = null) {
  let value = initial;
  let version = initial ? 1 : 0;
  const store: CounterStore & { value: () => CounterValue | null; bump: () => void } = {
    async read() {
      return value ? { value: structuredClone(value), etag: String(version) } : null;
    },
    async write(next, etag) {
      if ((etag ?? "0") !== String(version) || (etag === undefined && value)) return false;
      value = structuredClone(next);
      version++;
      return true;
    },
    value: () => value,
    bump: () => {
      value = { total: (value?.total ?? 0) + 1, byVariant: value?.byVariant ?? {} };
      version++;
    },
  };
  return store;
}

function post(body: unknown, headers: Record<string, string> = {}): Request {
  return new Request("https://example.test/api/flash-count", {
    method: "POST",
    headers: { "content-type": "application/json", "sec-fetch-site": "same-origin", ...headers },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

const known = knownImagesFromCatalog(catalog);

describe("install counter (server)", () => {
  it("knows every catalogued image", () => {
    expect(known.get(NO_BLE_SHA)).toBe("no-ble");
    expect(known.size).toBe(catalog.variants.reduce((n, v) => n + v.releases.length, 0));
  });

  it("counts a verified install of a catalogued image and reports the total", async () => {
    const store = memoryStore();
    const res = await handleFlashCount(post({ sha256: NO_BLE_SHA }), store, known);
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe("no-store");
    expect(await res.json()).toEqual({ total: 1 });
    const res2 = await handleFlashCount(post({ sha256: NO_BLE_SHA.toUpperCase() }), store, known);
    expect(await res2.json()).toEqual({ total: 2 });
    expect(store.value()).toEqual({ total: 2, byVariant: { "no-ble": 2 } });
  });

  it("GET returns the total without counting", async () => {
    const store = memoryStore({ total: 41, byVariant: { "no-ble": 41 } });
    const res = await handleFlashCount(new Request("https://example.test/api/flash-count"), store, known);
    expect(await res.json()).toEqual({ total: 41, byVariant: { "no-ble": 41 } });
    expect(store.value()?.total).toBe(41);
  });

  it("rejects cross-site, unknown, malformed and oversized requests without counting", async () => {
    const store = memoryStore();
    expect((await handleFlashCount(post({ sha256: NO_BLE_SHA }, { "sec-fetch-site": "cross-site" }), store, known)).status).toBe(403);
    expect((await handleFlashCount(post({ sha256: "0".repeat(64) }), store, known)).status).toBe(422);
    expect((await handleFlashCount(post("{not json"), store, known)).status).toBe(400);
    expect((await handleFlashCount(post({ sha256: NO_BLE_SHA, pad: "x".repeat(600) }), store, known)).status).toBe(413);
    expect((await handleFlashCount(post({ sha256: NO_BLE_SHA }, { "content-type": "text/plain" }), store, known)).status).toBe(415);
    expect((await handleFlashCount(new Request("https://example.test/", { method: "DELETE" }), store, known)).status).toBe(405);
    expect(store.value()).toBeNull();
  });

  it("does not lose a count when another install writes at the same time", async () => {
    const store = memoryStore({ total: 10, byVariant: {} });
    const realWrite = store.write.bind(store);
    let raced = false;
    store.write = async (v, etag) => {
      if (!raced) {
        raced = true;
        store.bump(); // a concurrent install lands between our read and our write
      }
      return realWrite(v, etag);
    };
    const result = await increment(store, "no-ble");
    expect(result.total).toBe(12);
    expect(store.value()?.total).toBe(12);
  });
});

describe("install counter (browser)", () => {
  it("sends only the image hash and returns the total", async () => {
    const fetchImpl = vi.fn(async () => new Response(JSON.stringify({ total: 7 }), { status: 200 }));
    expect(await reportVerifiedInstall(NO_BLE_SHA, fetchImpl as unknown as typeof fetch)).toBe(7);
    const [url, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("./api/flash-count");
    expect(init.method).toBe("POST");
    expect(init.credentials).toBe("omit");
    expect(JSON.parse(String(init.body))).toEqual({ sha256: NO_BLE_SHA });
  });

  it("stays silent when the counter is unavailable", async () => {
    const failing = vi.fn(async () => {
      throw new TypeError("offline");
    });
    expect(await reportVerifiedInstall(NO_BLE_SHA, failing as unknown as typeof fetch)).toBeNull();
    const notFound = vi.fn(async () => new Response("<html>", { status: 404 }));
    expect(await reportVerifiedInstall(NO_BLE_SHA, notFound as unknown as typeof fetch)).toBeNull();
    const weird = vi.fn(async () => new Response(JSON.stringify({ total: "lots" }), { status: 200 }));
    expect(await reportVerifiedInstall(NO_BLE_SHA, weird as unknown as typeof fetch)).toBeNull();
  });

  it("tells the log why the counter is missing", async () => {
    const reasons: string[] = [];
    const onFail = (r: string) => reasons.push(r);
    await reportVerifiedInstall(NO_BLE_SHA, vi.fn(async () => new Response("", { status: 404 })) as unknown as typeof fetch, 1000, onFail);
    await reportVerifiedInstall(NO_BLE_SHA, vi.fn(async () => Promise.reject(new TypeError("Failed to fetch"))) as unknown as typeof fetch, 1000, onFail);
    const never = vi.fn((_u: string, init: RequestInit) => new Promise<Response>((_, rej) => init.signal!.addEventListener("abort", () => rej(new DOMException("aborted", "AbortError")))));
    await reportVerifiedInstall(NO_BLE_SHA, never as unknown as typeof fetch, 20, onFail);
    expect(reasons).toEqual(["HTTP 404", "Failed to fetch", "no answer within 0 s"]);
  });

  it("warms the counter up with a read-only GET that sends nothing and never throws", async () => {
    const fetchImpl = vi.fn(async () => new Response("{}", { status: 200 }));
    warmUpCounter(fetchImpl as unknown as typeof fetch);
    const [url, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("./api/flash-count");
    expect(init.method).toBe("GET");
    expect(init.body).toBeUndefined();
    expect(() => warmUpCounter((() => Promise.reject(new Error("offline"))) as unknown as typeof fetch)).not.toThrow();
  });
});

describe("install counter (unlisted stats page)", () => {
  it("keeps only well-formed totals", async () => {
    const { parseTotals } = await import("../../src/stats/page");
    expect(parseTotals({ total: 12, byVariant: { "no-ble": 9, ble: 3 } })).toEqual({ total: 12, byVariant: { "no-ble": 9, ble: 3 } });
    expect(parseTotals({ total: 5 })).toEqual({ total: 5, byVariant: {} });
    expect(parseTotals({ total: 5, byVariant: { ble: "x", "no-ble": -1, other: 2 } })).toEqual({ total: 5, byVariant: { other: 2 } });
    expect(parseTotals({ total: "lots" })).toBeNull();
    expect(parseTotals(null)).toBeNull();
  });
});
