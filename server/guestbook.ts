/**
 * Guestbook (served by two Netlify Functions, see netlify/functions/guestbook*.mts).
 *
 *   GET  /api/guestbook            -> { entries }  approved messages, newest first (what everyone sees)
 *   GET  /api/guestbook/challenge  -> a proof-of-work challenge (ALTCHA), solved invisibly by the page
 *   POST /api/guestbook            -> sends a message; it waits for the moderator's approval
 *   GET  /api/guestbook/admin      -> { pending, approved }      (moderator only)
 *   POST /api/guestbook/admin      -> { action, id }: approve, reject or remove (moderator only)
 *
 * Protection against spam and abuse, in the order it is checked:
 * same-origin request, size limit, honeypot field, ALTCHA proof of work (self-hosted, no third party, no cookie),
 * one use per challenge, field validation, automatic moderation (server/guestbook-moderation.ts),
 * 3 messages per connection per day, at most 200 messages waiting for review.
 *
 * Privacy: only what the visitor typed, the page language and the submission time are stored.
 * The rate limit keeps a keyed hash of the IP address for the current day only (never the address itself);
 * these hashes are deleted after two days at most. A rejected message is deleted, not archived.
 * The moderator signs in with a secret set as the GUESTBOOK_ADMIN_TOKEN environment variable.
 */
import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { createChallenge, randomInt, verifySolution, type Challenge, type Solution } from "altcha-lib";
import { deriveKey } from "altcha-lib/algorithms/web/pbkdf2";
import { parseSubmission, type Entry } from "../src/guestbook/model";
import { moderate } from "./guestbook-moderation";

/** Minimal key-value storage, implemented by Netlify Blobs in production and by a Map in tests. */
export interface GuestbookStore {
  get<T>(key: string): Promise<T | null>;
  set(key: string, value: unknown): Promise<void>;
  /** Writes only if the key does not exist yet; returns false if it did. */
  setIfNew(key: string, value: unknown): Promise<boolean>;
  delete(key: string): Promise<void>;
  list(prefix: string): Promise<string[]>;
}

export interface RequestInfo {
  /** Client IP address as seen by the platform (only used, hashed, for the daily rate limit). */
  ip: string;
  now?: Date;
  /** Proof-of-work difficulty; only tests lower it. */
  pow?: { cost: number; min: number; max: number };
}

export const LIMITS_SERVER = { maxBody: 4096, perDay: 3, maxPending: 200, challengeMinutes: 30 } as const;
const POW = { algorithm: "PBKDF2/SHA-256", cost: 2_000, min: 4_000, max: 9_000 } as const;
const HEADERS = { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", "X-Robots-Tag": "noindex" };

function json(status: number, body: unknown, extra: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), { status, headers: { ...HEADERS, ...extra } });
}

const day = (d: Date) => d.toISOString().slice(0, 10);

/** A random secret created once and kept in the store: signs challenges and keys the IP hashes. */
export async function serverSecret(store: GuestbookStore): Promise<string> {
  const existing = await store.get<{ secret: string }>("config/secret");
  if (existing?.secret) return existing.secret;
  const secret = randomBytes(32).toString("hex");
  if (await store.setIfNew("config/secret", { secret })) return secret;
  return (await store.get<{ secret: string }>("config/secret"))!.secret;
}

export function newId(now: Date): string {
  return `${now.getTime().toString(36)}-${randomBytes(5).toString("hex")}`;
}

/** What everyone may see of an entry: no flags, and only the day. */
function publicEntry(e: Entry) {
  return { id: e.id, name: e.name, country: e.country, radio: e.radio, message: e.message, lang: e.lang, date: e.createdAt.slice(0, 10) };
}

async function readAll(store: GuestbookStore, prefix: "pending/" | "approved/"): Promise<Entry[]> {
  const keys = await store.list(prefix);
  const entries = await Promise.all(keys.map((k) => store.get<Entry>(k)));
  return entries.filter((e): e is Entry => Boolean(e)).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

/** Deletes rate-limit and used-challenge records older than yesterday. */
async function cleanUp(store: GuestbookStore, now: Date): Promise<void> {
  const keep = new Set([day(now), day(new Date(now.getTime() - 86_400_000))]);
  for (const prefix of ["rate/", "used/"]) {
    for (const key of await store.list(prefix)) if (!keep.has(key.split("/")[1] ?? "")) await store.delete(key);
  }
}

export async function handleGuestbook(req: Request, store: GuestbookStore, info: RequestInfo): Promise<Response> {
  const now = info.now ?? new Date();
  const path = new URL(req.url).pathname.replace(/\/+$/, "");

  if (path.endsWith("/challenge")) {
    if (req.method !== "GET") return json(405, { error: "method_not_allowed" }, { Allow: "GET" });
    const secret = await serverSecret(store);
    const level = info.pow ?? POW;
    const challenge = await createChallenge({
      algorithm: POW.algorithm,
      cost: level.cost,
      counter: randomInt(level.min, level.max),
      deriveKey,
      hmacSignatureSecret: secret,
      hmacKeySignatureSecret: `${secret}:key`,
      expiresAt: new Date(now.getTime() + LIMITS_SERVER.challengeMinutes * 60_000),
    });
    return json(200, challenge);
  }

  if (req.method === "GET") return json(200, { entries: (await readAll(store, "approved/")).map(publicEntry) }, { "Cache-Control": "no-cache" });
  if (req.method !== "POST") return json(405, { error: "method_not_allowed" }, { Allow: "GET, POST" });

  // Browsers always send Sec-Fetch-Site; only accept requests made by our own page.
  if (req.headers.get("sec-fetch-site") !== "same-origin") return json(403, { error: "forbidden" });
  if (!(req.headers.get("content-type") ?? "").startsWith("application/json")) return json(415, { error: "unsupported_media_type" });
  const text = await req.text();
  if (text.length > LIMITS_SERVER.maxBody) return json(413, { error: "too_large" });
  let body: Record<string, unknown>;
  try {
    body = JSON.parse(text) as Record<string, unknown>;
  } catch {
    return json(400, { error: "bad_json" });
  }
  if (!body || typeof body !== "object") return json(400, { error: "bad_json" });

  // Honeypot: a field hidden from people. Bots that fill it get a normal-looking answer and nothing is stored.
  if (typeof body.website === "string" && body.website.trim() !== "") return json(202, { status: "pending" });

  // Proof of work, signed by this server, not expired, and used only once.
  const secret = await serverSecret(store);
  const pow = body.altcha as { challenge?: Challenge; solution?: Solution } | undefined;
  if (!pow?.challenge?.parameters || !pow.solution) return json(403, { error: "challenge" });
  let verified = false;
  try {
    verified = (
      await verifySolution({ challenge: pow.challenge, solution: pow.solution, deriveKey, hmacSignatureSecret: secret, hmacKeySignatureSecret: `${secret}:key` })
    ).verified;
  } catch {
    verified = false;
  }
  if (!verified) return json(403, { error: "challenge" });

  const parsed = parseSubmission(body);
  if (!parsed.ok) return json(400, { error: "invalid", field: parsed.field });
  const verdict = moderate(parsed.value.name, parsed.value.message);
  if (!verdict.ok) return json(422, { error: "refused", reason: verdict.reason });

  const nonce = String(pow.challenge.parameters.nonce).slice(0, 64);
  if (!(await store.setIfNew(`used/${day(now)}/${nonce}`, 1))) return json(403, { error: "challenge" });

  await cleanUp(store, now);
  const rateKey = `rate/${day(now)}/${createHmac("sha256", secret).update(`${day(now)}|${info.ip}`).digest("hex").slice(0, 32)}`;
  const count = (await store.get<{ n: number }>(rateKey))?.n ?? 0;
  if (count >= LIMITS_SERVER.perDay) return json(429, { error: "too_many" });
  if ((await store.list("pending/")).length >= LIMITS_SERVER.maxPending) return json(503, { error: "full" });
  await store.set(rateKey, { n: count + 1 });

  const entry: Entry = { id: newId(now), createdAt: now.toISOString(), ...parsed.value, ...(verdict.flags.length ? { flags: verdict.flags } : {}) };
  await store.set(`pending/${entry.id}`, entry);
  return json(202, { status: "pending" });
}

/** Constant-time comparison of the bearer token with the configured secret. */
export function isModerator(req: Request, adminToken: string | undefined): boolean {
  if (!adminToken || adminToken.length < 16) return false;
  const given = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
  const a = createHash("sha256").update(given).digest();
  const b = createHash("sha256").update(adminToken).digest();
  return given.length > 0 && timingSafeEqual(a, b);
}

const ID = /^[a-z0-9]{6,12}-[a-f0-9]{10}$/;

export async function handleAdmin(req: Request, store: GuestbookStore, adminToken: string | undefined): Promise<Response> {
  if (!adminToken || adminToken.length < 16) return json(503, { error: "not_configured" });
  if (req.method !== "GET" && req.method !== "POST") return json(405, { error: "method_not_allowed" }, { Allow: "GET, POST" });
  if (req.headers.get("sec-fetch-site") !== "same-origin") return json(403, { error: "forbidden" });
  if (!isModerator(req, adminToken)) return json(401, { error: "unauthorized" });

  if (req.method === "GET") return json(200, { pending: await readAll(store, "pending/"), approved: await readAll(store, "approved/") });

  let body: { action?: unknown; id?: unknown };
  try {
    body = JSON.parse((await req.text()).slice(0, 1024)) as typeof body;
  } catch {
    return json(400, { error: "bad_json" });
  }
  const id = typeof body.id === "string" && ID.test(body.id) ? body.id : null;
  if (!id) return json(400, { error: "bad_id" });
  switch (body.action) {
    case "approve": {
      const entry = await store.get<Entry>(`pending/${id}`);
      if (!entry) return json(404, { error: "not_found" });
      await store.set(`approved/${id}`, entry);
      await store.delete(`pending/${id}`);
      return json(200, { ok: true });
    }
    case "reject":
      await store.delete(`pending/${id}`);
      return json(200, { ok: true });
    case "remove":
      await store.delete(`approved/${id}`);
      return json(200, { ok: true });
    default:
      return json(400, { error: "bad_action" });
  }
}
