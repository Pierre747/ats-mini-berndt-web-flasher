/**
 * Anonymous install counter (Netlify Function at /api/flash-count, see server/flash-count.ts).
 * Called once, only after an install has been written AND verified by MD5. Sends only the SHA-256 of the
 * firmware image (a public value from the catalogue), never anything about the person or the radio.
 * Any failure (no function on this host, offline, timeout) is silent on screen: the counter is simply not shown.
 * The reason is passed to `onFail` so that it appears in the flasher's log, to help diagnose a missing counter.
 */
export const COUNTER_URL = "./api/flash-count";

export async function reportVerifiedInstall(
  imageSha256: string,
  fetchImpl: typeof fetch = fetch,
  timeoutMs = 20_000,
  onFail: (reason: string) => void = () => undefined,
): Promise<number | null> {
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
    if (!res.ok) {
      onFail(`HTTP ${res.status}${res.statusText ? ` ${res.statusText}` : ""}`);
      return null;
    }
    const body = (await res.json()) as { total?: unknown };
    if (typeof body.total === "number" && Number.isSafeInteger(body.total) && body.total > 0) return body.total;
    onFail("unexpected answer");
    return null;
  } catch (e) {
    onFail(ctrl.signal.aborted ? `no answer within ${Math.round(timeoutMs / 1000)} s` : e instanceof Error ? e.message : String(e));
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Wakes the counter function up while the radio is being written (a read-only GET, nothing is sent),
 * so that the report at the end does not wait for a cold start. Failures are ignored.
 */
export function warmUpCounter(fetchImpl: typeof fetch = fetch): void {
  try {
    void fetchImpl(COUNTER_URL, { method: "GET", credentials: "omit", cache: "no-store" }).catch(() => undefined);
  } catch {
    /* ignored */
  }
}
