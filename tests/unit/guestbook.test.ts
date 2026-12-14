// @vitest-environment node
import { describe, expect, it, vi } from "vitest";
import { solveChallenge, type Challenge } from "altcha-lib";
import { deriveKey } from "altcha-lib/algorithms/web/pbkdf2";
import { handleAdmin, handleGuestbook, isModerator } from "../../server/guestbook";
import { moderate } from "../../server/guestbook-moderation";
import { buildDigest, isoWeek, runDigest, translateToGerman } from "../../server/guestbook-digest";
import { runNotify } from "../../server/guestbook-notify";
import { cleanText, flagEmoji, parseSubmission, type Entry } from "../../src/guestbook/model";
import { memoryGuestbook } from "../helpers/memory-guestbook";

const BASE = "https://example.test/api/guestbook";
const TOKEN = "a-long-moderator-secret-0123456789";
const same = { "sec-fetch-site": "same-origin" };

async function pow(store: ReturnType<typeof memoryGuestbook>) {
  const res = await handleGuestbook(new Request(`${BASE}/challenge`), store, { ip: "1.2.3.4", pow: { cost: 10, min: 10, max: 200 } });
  const challenge = (await res.json()) as Challenge;
  const solution = await solveChallenge({ challenge, deriveKey });
  return { challenge, solution };
}

function post(body: unknown, headers: Record<string, string> = same) {
  return new Request(BASE, { method: "POST", headers: { "content-type": "application/json", ...headers }, body: JSON.stringify(body) });
}

const good = { name: "Sam", country: "FR", radio: "v4", message: "Merci beaucoup pour ce firmware !", lang: "fr" };

describe("guestbook model", () => {
  it("cleans text and validates fields", () => {
    expect(cleanText("  a​b ‮ c  ", false)).toBe("ab c");
    expect(cleanText("x\r\n\r\n\r\n\r\ny", true)).toBe("x\n\ny");
    expect(parseSubmission(good)).toEqual({ ok: true, value: good });
    expect(parseSubmission({ ...good, name: "  " })).toEqual({ ok: false, field: "name" });
    expect(parseSubmission({ ...good, message: "x".repeat(601) })).toEqual({ ok: false, field: "message" });
    expect(parseSubmission({ ...good, country: "ZZ" })).toEqual({ ok: false, field: "country" });
    expect(parseSubmission({ ...good, radio: "v9" })).toEqual({ ok: false, field: "radio" });
    expect(flagEmoji("DE")).toBe("🇩🇪");
  });
});

describe("automatic moderation (EN/FR/DE)", () => {
  it.each([
    "Merci beaucoup Berndt, super firmware !",
    "Danke für die tolle Arbeit, der Kanal 5 kommt super rein.",
    "Thanks, this firmware kills it. Greetings from Scunthorpe.",
    "Les pros et les cons : que des pros. Une gerbe de fleurs pour vous !",
  ])("accepts %s", (text) => expect(moderate("Sam", text).ok).toBe(true));

  it.each([
    ["f*ck this radio", "language"],
    ["quel connard", "language"],
    ["du Arschloch", "language"],
    ["I will kill you", "violence"],
    ["je vais te tuer", "violence"],
    ["ich bringe dich um", "violence"],
    ["Heil Hitler", "violence"],
    ["cheap pills at http://spam.example", "links"],
    ["visit www.spam.example", "links"],
  ])("refuses %s", (text, reason) => expect(moderate("Sam", text)).toEqual({ ok: false, reason }));

  it("checks the name too, and flags what deserves a look", () => {
    expect(moderate("Arschloch", "Danke").ok).toBe(false);
    expect(moderate("Sam", "see hjberndt.de")).toEqual({ ok: true, flags: ["domain"] });
  });
});

describe("guestbook API", () => {
  it("accepts a valid message as pending, invisible until approved", async () => {
    const store = memoryGuestbook();
    const res = await handleGuestbook(post({ ...good, altcha: await pow(store) }), store, { ip: "1.2.3.4" });
    expect(res.status).toBe(202);
    const pending = await store.list("pending/");
    expect(pending).toHaveLength(1);
    const list = await (await handleGuestbook(new Request(BASE), store, { ip: "x" })).json();
    expect(list).toEqual({ entries: [] });
    // No IP address is stored anywhere, only a keyed hash for the day.
    expect(JSON.stringify([...store.data.entries()])).not.toContain("1.2.3.4");
  });

  it("refuses cross-site requests, missing or reused proofs of work", async () => {
    const store = memoryGuestbook();
    expect((await handleGuestbook(post({ ...good, altcha: await pow(store) }, { "sec-fetch-site": "cross-site" }), store, { ip: "a" })).status).toBe(403);
    expect((await handleGuestbook(post(good), store, { ip: "a" })).status).toBe(403);
    const proof = await pow(store);
    expect((await handleGuestbook(post({ ...good, altcha: proof }), store, { ip: "a" })).status).toBe(202);
    expect((await handleGuestbook(post({ ...good, altcha: proof }), store, { ip: "a" })).status).toBe(403);
  });

  it("silently drops bots that fill the honeypot", async () => {
    const store = memoryGuestbook();
    const res = await handleGuestbook(post({ ...good, website: "http://x", altcha: await pow(store) }), store, { ip: "a" });
    expect(res.status).toBe(202);
    expect(await store.list("pending/")).toHaveLength(0);
  });

  it("explains refusals and stores nothing", async () => {
    const store = memoryGuestbook();
    const res = await handleGuestbook(post({ ...good, message: "va crever", altcha: await pow(store) }), store, { ip: "a" });
    expect(res.status).toBe(422);
    expect(await res.json()).toEqual({ error: "refused", reason: "violence" });
    expect(await store.list("pending/")).toHaveLength(0);
  });

  it("limits each connection to 3 messages a day", async () => {
    const store = memoryGuestbook();
    const statuses = [];
    for (let i = 0; i < 4; i++) statuses.push((await handleGuestbook(post({ ...good, altcha: await pow(store) }), store, { ip: "9.9.9.9" })).status);
    expect(statuses).toEqual([202, 202, 202, 429]);
    expect((await handleGuestbook(post({ ...good, altcha: await pow(store) }), store, { ip: "8.8.8.8" })).status).toBe(202);
  }, 30_000);
});

describe("moderation API", () => {
  const admin = (method: string, token?: string, body?: unknown) =>
    new Request(`${BASE}/admin`, { method, headers: { ...same, ...(token ? { authorization: `Bearer ${token}` } : {}) }, body: body ? JSON.stringify(body) : undefined });

  it("is closed until a long secret is configured, and checks it", async () => {
    const store = memoryGuestbook();
    expect((await handleAdmin(admin("GET", TOKEN), store, undefined)).status).toBe(503);
    expect((await handleAdmin(admin("GET", "short"), store, "short")).status).toBe(503);
    expect((await handleAdmin(admin("GET", "wrong-secret-xxxxxxxxxxxx"), store, TOKEN)).status).toBe(401);
    expect((await handleAdmin(admin("GET"), store, TOKEN)).status).toBe(401);
    expect(isModerator(admin("GET", TOKEN), TOKEN)).toBe(true);
  });

  it("approves, rejects and removes", async () => {
    const store = memoryGuestbook();
    for (const message of ["Premier message", "Deuxième message"]) await handleGuestbook(post({ ...good, message, altcha: await pow(store) }), store, { ip: message });
    const { pending } = (await (await handleAdmin(admin("GET", TOKEN), store, TOKEN)).json()) as { pending: Entry[] };
    expect(pending).toHaveLength(2);
    expect((await handleAdmin(admin("POST", TOKEN, { action: "approve", id: pending[0]!.id }), store, TOKEN)).status).toBe(200);
    expect((await handleAdmin(admin("POST", TOKEN, { action: "reject", id: pending[1]!.id }), store, TOKEN)).status).toBe(200);
    const list = (await (await handleGuestbook(new Request(BASE), store, { ip: "x" })).json()) as { entries: { message: string; date: string }[] };
    expect(list.entries.map((e) => e.message)).toEqual([pending[0]!.message]);
    expect(list.entries[0]).not.toHaveProperty("createdAt");
    expect(await store.list("pending/")).toHaveLength(0);
    expect((await handleAdmin(admin("POST", TOKEN, { action: "remove", id: pending[0]!.id }), store, TOKEN)).status).toBe(200);
    expect(await store.list("approved/")).toHaveLength(0);
    expect((await handleAdmin(admin("POST", TOKEN, { action: "approve", id: "../config/secret" }), store, TOKEN)).status).toBe(400);
  }, 30_000);
});

describe("weekly digest", () => {
  const env = { GUESTBOOK_DIGEST_ENABLED: "true", GUESTBOOK_DIGEST_TO: "author@example.test", GUESTBOOK_DIGEST_FROM: "us@example.test", BREVO_API_KEY: "k" };
  const entry = (id: string, message: string): Entry => ({ id, createdAt: "2026-12-13T10:00:00.000Z", name: "Sam <b>", country: "DE", radio: "v4", message, lang: "de" });

  it("is off unless fully configured", async () => {
    const store = memoryGuestbook();
    await store.set("approved/a", entry("a", "Danke"));
    const f = vi.fn();
    expect(await runDigest(store, { ...env, GUESTBOOK_DIGEST_ENABLED: "" }, f)).toBe("disabled");
    expect(await runDigest(store, { ...env, BREVO_API_KEY: "" }, f)).toBe("disabled");
    expect(f).not.toHaveBeenCalled();
  });

  it("sends new messages once, in one e-mail, and skips empty weeks", async () => {
    const store = memoryGuestbook();
    await store.set("approved/a", entry("a", "Danke"));
    await store.set("approved/b", entry("b", "Merci"));
    const f = vi.fn(async () => new Response("{}", { status: 201 }));
    expect(await runDigest(store, env, f)).toEqual({ sent: 2, translated: 0 });
    expect(f).toHaveBeenCalledTimes(1);
    const body = JSON.parse((f.mock.calls[0] as unknown as [string, RequestInit])[1].body as string);
    expect(body.to).toEqual([{ email: "author@example.test" }]);
    expect(body.htmlContent).toContain("Sam &lt;b&gt;");
    expect(await runDigest(store, env, f)).toBe("nothing_new");
    await store.set("approved/c", entry("c", "Thanks"));
    expect(await runDigest(store, env, f)).toEqual({ sent: 1, translated: 0 });
  });

  it("does not mark anything when the e-mail fails", async () => {
    const store = memoryGuestbook();
    await store.set("approved/a", entry("a", "Danke"));
    await expect(runDigest(store, env, async () => new Response("", { status: 401 }))).rejects.toThrow();
    expect((await store.get<Entry>("approved/a"))?.digestSentAt).toBeUndefined();
  });

  it("writes in German", () => {
    expect(buildDigest([{ entry: entry("a", "Danke") }]).subject).toMatch(/Eine neue Nachricht/);
    expect(isoWeek(new Date("2026-12-13T12:00:00Z"))).toBe(50);
  });

  it("adds German translations from DeepL, but not for German messages", async () => {
    const deepl = vi.fn(async (_url: string, init: RequestInit) => {
      expect(JSON.parse(init.body as string)).toMatchObject({ text: ["Merci !", "Danke!"], target_lang: "DE" });
      return Response.json({ translations: [{ detected_source_language: "FR", text: "Danke!" }, { detected_source_language: "DE", text: "Danke!" }] });
    });
    const items = await translateToGerman([entry("a", "Merci !"), entry("b", "Danke!")], "key:fx", deepl as unknown as typeof fetch);
    expect(deepl.mock.calls[0]![0]).toBe("https://api-free.deepl.com/v2/translate");
    expect(items.map((i) => i.german)).toEqual(["Danke!", undefined]);
    const mail = buildDigest(items);
    expect(mail.html).toContain("Deutsche Übersetzung · Original: Französisch");
    expect(mail.html).toContain("„Merci !“");
  });

  it("still sends the originals when the translation fails", async () => {
    const items = await translateToGerman([entry("a", "Merci")], "key:fx", (async () => new Response("", { status: 456 })) as typeof fetch);
    expect(items).toEqual([{ entry: entry("a", "Merci") }]);
  });
});

describe("moderator alert", () => {
  const pending = (id: string, message: string): Entry => ({ id, createdAt: `2026-12-14T1${id.length}:00:00.000Z`, name: "Sam", country: "FR", radio: "v4", message, lang: "fr" });

  it("is off without a channel", async () => {
    expect(await runNotify(memoryGuestbook(), {}, vi.fn())).toBe("disabled");
    expect(await runNotify(memoryGuestbook(), { GUESTBOOK_NTFY_TOPIC: "short" }, vi.fn())).toBe("disabled");
  });

  it("announces waiting messages once, by e-mail and phone, and skips quiet hours", async () => {
    const store = memoryGuestbook();
    await store.set("pending/a", pending("a", "Merci beaucoup !"));
    await store.set("pending/b", pending("b", "Danke!"));
    const f = vi.fn(async () => new Response("{}", { status: 200 }));
    const env = { GUESTBOOK_NOTIFY_TO: "me@example.test", BREVO_API_KEY: "k", GUESTBOOK_NTFY_TOPIC: "gb-0123456789abcdef" };
    expect(await runNotify(store, env, f)).toEqual({ notified: 2, channels: ["email", "push"] });
    const push = JSON.parse((f.mock.calls[1] as unknown as [string, RequestInit])[1].body as string);
    expect(push).toMatchObject({ topic: "gb-0123456789abcdef", title: "Livre d'or : 2 messages à valider", click: expect.stringContaining("/guestbook/admin/") });
    expect(await runNotify(store, env, f)).toBe("nothing_new");
    expect(f).toHaveBeenCalledTimes(2);
  });

  it("tries again next hour when every channel failed", async () => {
    const store = memoryGuestbook();
    await store.set("pending/a", pending("a", "Merci"));
    await expect(runNotify(store, { GUESTBOOK_NTFY_TOPIC: "gb-0123456789abcdef" }, async () => new Response("", { status: 500 }))).rejects.toThrow();
    expect((await store.get<Entry>("pending/a"))?.notifiedAt).toBeUndefined();
  });
});
