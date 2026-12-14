/**
 * Anonymous install counter (Netlify Function at /api/flash-count, see server/flash-count.ts).
 * Called once, only after an install has been written AND verified by MD5. Sends only the SHA-256 of the
 * firmware image (a public value from the catalogue), never anything about the person or the radio.
 * Any failure (no function on this host, offline, timeout) is silent: the counter is simply not shown.
 */
export const COUNTER_URL = "./api/flash-count";

export async function reportVerifiedInstall(imageSha256: string, fetchImpl: typeof fetch = fetch, timeoutMs = 6000): Promise<number | null> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetchImpl(COUNTER_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sha256: imageSha256 }),
      credentials: "omit",
      cache: "no-store",
      signal: ctrl.signal,
    });
    if (!res.ok) return null;
    const body = (await res.json()) as { total?: unknown };
    return typeof body.total === "number" && Number.isSafeInteger(body.total) && body.total > 0 ? body.total : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}
