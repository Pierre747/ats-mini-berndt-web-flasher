/**
 * Anonymous counter of verified installs (served by a Netlify Function).
 *
 * Privacy: the browser sends only the SHA-256 of the firmware image it has just written and verified.
 * Nothing about the person or the radio is sent or stored (no IP, no cookie, no MAC address, no timestamp per install).
 * The stored value is a single JSON document: { total, byVariant }.
 *
 * The counter is indicative, not proof: anyone can send the same request. The checks below only keep out
 * accidental or cross-site requests and values that are not a catalogued firmware image.
 */

export interface CounterValue {
  total: number;
  byVariant: Record<string, number>;
}

/** Minimal storage interface, implemented by Netlify Blobs in production and by a fake in tests. */
export interface CounterStore {
  read(): Promise<{ value: CounterValue; etag?: string } | null>;
  /** Writes only if the entry is unchanged since `etag` (or does not exist yet when `etag` is undefined). */
  write(value: CounterValue, etag: string | undefined): Promise<boolean>;
}

const JSON_HEADERS = { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" };
const MAX_BODY = 512;
const MAX_ATTEMPTS = 6;

function json(status: number, body: unknown, extra: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), { status, headers: { ...JSON_HEADERS, ...extra } });
}

function emptyValue(): CounterValue {
  return { total: 0, byVariant: {} };
}

/** Increment with optimistic concurrency, so that two installs finishing at the same time are both counted. */
export async function increment(store: CounterStore, variant: string): Promise<CounterValue> {
  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    const current = await store.read();
    const value = current?.value ?? emptyValue();
    const next: CounterValue = {
      total: value.total + 1,
      byVariant: { ...value.byVariant, [variant]: (value.byVariant[variant] ?? 0) + 1 },
    };
    if (await store.write(next, current?.etag)) return next;
  }
  throw new Error("counter busy");
}

/**
 * GET  -> { total, byVariant } (read-only; byVariant feeds the unlisted stats page /documentation/stats/)
 * POST { sha256 } -> { total } after counting one verified install of a catalogued image.
 * `knownImages` maps a binary SHA-256 to its variant id.
 */
export async function handleFlashCount(req: Request, store: CounterStore, knownImages: ReadonlyMap<string, string>): Promise<Response> {
  if (req.method === "GET") {
    const current = await store.read();
    return json(200, { total: current?.value.total ?? 0, byVariant: current?.value.byVariant ?? {} });
  }
  if (req.method !== "POST") return json(405, { error: "method_not_allowed" }, { Allow: "GET, POST" });

  // Browsers always send Sec-Fetch-Site; only accept requests made by our own page.
  if (req.headers.get("sec-fetch-site") !== "same-origin") return json(403, { error: "forbidden" });
  if (!(req.headers.get("content-type") ?? "").startsWith("application/json")) return json(415, { error: "unsupported_media_type" });

  const text = await req.text();
  if (text.length > MAX_BODY) return json(413, { error: "too_large" });
  let sha: unknown;
  try {
    sha = (JSON.parse(text) as { sha256?: unknown }).sha256;
  } catch {
    return json(400, { error: "bad_json" });
  }
  const variant = typeof sha === "string" ? knownImages.get(sha.toLowerCase()) : undefined;
  if (!variant) return json(422, { error: "unknown_image" });

  try {
    const value = await increment(store, variant);
    return json(200, { total: value.total });
  } catch {
    return json(503, { error: "busy" });
  }
}

/** Binary SHA-256 -> variant id, for every release in the catalogue. */
export function knownImagesFromCatalog(catalog: { variants: { id: string; releases: { binary: { sha256: string } }[] }[] }): Map<string, string> {
  const map = new Map<string, string>();
  for (const v of catalog.variants) for (const r of v.releases) map.set(r.binary.sha256.toLowerCase(), v.id);
  return map;
}
