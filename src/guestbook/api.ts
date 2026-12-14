/** Browser side of the guestbook API (see server/guestbook.ts). */
import { solveChallenge, type Challenge, type Solution } from "altcha-lib";
import { deriveKey } from "altcha-lib/algorithms/web/pbkdf2";
import type { EntryLang, RadioModel, Submission } from "./model";

export const API = "../api/guestbook";

export interface PublicEntry {
  id: string;
  name: string;
  country: string;
  radio: RadioModel;
  message: string;
  lang: EntryLang;
  date: string;
}

export type SendResult =
  | { ok: true }
  | { ok: false; error: "invalid" | "language" | "violence" | "links" | "too_many" | "full" | "challenge" | "network" | "unavailable"; field?: string };

export async function loadEntries(fetchImpl: typeof fetch = fetch): Promise<PublicEntry[] | null> {
  try {
    const res = await fetchImpl(API, { credentials: "omit", cache: "no-cache" });
    if (!res.ok) return null;
    const body = (await res.json()) as { entries?: PublicEntry[] };
    return Array.isArray(body.entries) ? body.entries : null;
  } catch {
    return null;
  }
}

/**
 * Anti-bot proof of work (ALTCHA, self-hosted): the page fetches a challenge from our own server and solves it
 * in the background while the visitor writes (one to a few seconds of computation, nothing to click).
 */
export async function solvePow(fetchImpl: typeof fetch = fetch): Promise<{ challenge: Challenge; solution: Solution } | null> {
  try {
    const res = await fetchImpl(`${API}/challenge`, { credentials: "omit", cache: "no-store" });
    if (!res.ok) return null;
    const challenge = (await res.json()) as Challenge;
    const solution = await solveChallenge({ challenge, deriveKey });
    return solution ? { challenge, solution } : null;
  } catch {
    return null;
  }
}

export async function sendEntry(
  entry: Submission & { website: string },
  pow: { challenge: Challenge; solution: Solution },
  fetchImpl: typeof fetch = fetch,
): Promise<SendResult> {
  let res: Response;
  try {
    res = await fetchImpl(API, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...entry, altcha: pow }),
      credentials: "omit",
      cache: "no-store",
    });
  } catch {
    return { ok: false, error: "network" };
  }
  if (res.ok) return { ok: true };
  let body: { error?: string; reason?: string; field?: string } = {};
  try {
    body = (await res.json()) as typeof body;
  } catch {
    /* not JSON */
  }
  if (res.status === 422 && (body.reason === "language" || body.reason === "violence" || body.reason === "links")) return { ok: false, error: body.reason };
  if (res.status === 400 && body.error === "invalid") return { ok: false, error: "invalid", field: body.field };
  if (res.status === 429) return { ok: false, error: "too_many" };
  if (res.status === 403 && body.error === "challenge") return { ok: false, error: "challenge" };
  if (res.status === 503 && body.error === "full") return { ok: false, error: "full" };
  return { ok: false, error: "unavailable" };
}
