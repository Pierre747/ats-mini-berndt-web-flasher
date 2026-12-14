/**
 * Weekly e-mail digest of new guestbook messages for the firmware author (OFF unless configured).
 *
 * Runs every Sunday (netlify/functions/guestbook-digest.mts). If messages were published since the last digest,
 * they are all sent in ONE e-mail; if there are none, nothing is sent that week. Each message that went out is then
 * marked with `digestSentAt`, so it is never sent again; messages published later go in the next digest.
 *
 * Configuration, only in the site's environment variables (never in the repository):
 *   GUESTBOOK_DIGEST_ENABLED = "true"   master switch, anything else = off
 *   GUESTBOOK_DIGEST_TO                  recipient address
 *   GUESTBOOK_DIGEST_FROM                sender address verified in Brevo
 *   BREVO_API_KEY                        Brevo transactional e-mail API key (free plan: 300 e-mails per day)
 */
import type { Entry } from "../src/guestbook/model";
import type { GuestbookStore } from "./guestbook";

export interface DigestEnv {
  GUESTBOOK_DIGEST_ENABLED?: string;
  GUESTBOOK_DIGEST_TO?: string;
  GUESTBOOK_DIGEST_FROM?: string;
  BREVO_API_KEY?: string;
}

export type DigestOutcome = "disabled" | "nothing_new" | { sent: number };

const SITE = "https://ats-mini-berndt-web-flasher.netlify.app/guestbook/";
const BREVO = "https://api.brevo.com/v3/smtp/email";
const RADIO: Record<string, string> = { v1: "ATS Mini V1", v3: "ATS Mini V3/V3s", v4: "ATS Mini V4", other: "anderes Radio", unknown: "" };

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

function countryName(code: string): string {
  if (!code) return "";
  try {
    return new Intl.DisplayNames(["de"], { type: "region" }).of(code) ?? code;
  } catch {
    return code;
  }
}

function meta(e: Entry): string {
  const date = new Intl.DateTimeFormat("de-DE", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(e.createdAt));
  return [countryName(e.country), RADIO[e.radio], date].filter(Boolean).join(" · ");
}

/** The e-mail, in German (the author's language); messages are quoted exactly as published. */
export function buildDigest(entries: Entry[]): { subject: string; text: string; html: string } {
  const n = entries.length;
  const subject = n === 1 ? "Eine neue Nachricht im Gästebuch für Ihre ATS-Mini-Firmware" : `${n} neue Nachrichten im Gästebuch für Ihre ATS-Mini-Firmware`;
  const intro = `Hallo Herr Berndt,\n\n${n === 1 ? "diese Woche hat Ihnen jemand" : `diese Woche haben Ihnen ${n} Personen`} im Gästebuch des ATS Mini Berndt Web Flashers geschrieben:`;
  const outro = `Alle Nachrichten: ${SITE}\n\nViele Grüße\nSam & Pierrot\n\n--\nSie erhalten diese Zusammenfassung höchstens einmal pro Woche und nur, wenn es neue Nachrichten gibt. Eine kurze Antwort genügt, um sie abzubestellen.`;
  const text = [intro, ...entries.map((e) => `— ${e.name} (${meta(e)})\n${e.message}`), outro].join("\n\n");
  const html = `<div style="font-family:system-ui,sans-serif;line-height:1.5;color:#17122b;max-width:600px">
<p>Hallo Herr Berndt,</p>
<p>${n === 1 ? "diese Woche hat Ihnen jemand" : `diese Woche haben Ihnen ${n} Personen`} im Gästebuch des ATS Mini Berndt Web Flashers geschrieben:</p>
${entries
  .map(
    (e) => `<div style="border-left:3px solid #8b5cf6;padding:6px 12px;margin:14px 0;background:#f5f2ff;border-radius:6px">
<p style="margin:0 0 4px"><strong>${esc(e.name)}</strong> <span style="color:#5d5579;font-size:13px">${esc(meta(e))}</span></p>
<p style="margin:0;white-space:pre-line">${esc(e.message)}</p></div>`,
  )
  .join("\n")}
<p><a href="${SITE}" style="color:#6d28d9">Alle Nachrichten im Gästebuch</a></p>
<p>Viele Grüße<br>Sam &amp; Pierrot</p>
<p style="color:#5d5579;font-size:12px">Sie erhalten diese Zusammenfassung höchstens einmal pro Woche und nur, wenn es neue Nachrichten gibt. Eine kurze Antwort genügt, um sie abzubestellen.</p>
</div>`;
  return { subject, text, html };
}

export function digestConfigured(env: DigestEnv): boolean {
  return env.GUESTBOOK_DIGEST_ENABLED === "true" && Boolean(env.GUESTBOOK_DIGEST_TO && env.GUESTBOOK_DIGEST_FROM && env.BREVO_API_KEY);
}

export async function runDigest(store: GuestbookStore, env: DigestEnv, fetchImpl: typeof fetch = fetch, now = new Date()): Promise<DigestOutcome> {
  if (!digestConfigured(env)) return "disabled";
  const keys = await store.list("approved/");
  const approved = (await Promise.all(keys.map(async (key) => ({ key, entry: await store.get<Entry>(key) })))).filter(
    (x): x is { key: string; entry: Entry } => Boolean(x.entry),
  );
  const fresh = approved.filter((x) => !x.entry.digestSentAt).sort((a, b) => a.entry.createdAt.localeCompare(b.entry.createdAt));
  if (!fresh.length) return "nothing_new";

  const mail = buildDigest(fresh.map((x) => x.entry));
  const res = await fetchImpl(BREVO, {
    method: "POST",
    headers: { "api-key": env.BREVO_API_KEY!, "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({
      sender: { name: "ATS Mini Berndt Flasher", email: env.GUESTBOOK_DIGEST_FROM },
      to: [{ email: env.GUESTBOOK_DIGEST_TO }],
      replyTo: { email: env.GUESTBOOK_DIGEST_FROM },
      subject: mail.subject,
      textContent: mail.text,
      htmlContent: mail.html,
    }),
  });
  if (!res.ok) throw new Error(`Brevo answered HTTP ${res.status}`);

  const stamp = now.toISOString();
  for (const { key, entry } of fresh) {
    // Re-read so that a removal made meanwhile is not undone.
    if (await store.get<Entry>(key)) await store.set(key, { ...entry, digestSentAt: stamp });
  }
  return { sent: fresh.length };
}
