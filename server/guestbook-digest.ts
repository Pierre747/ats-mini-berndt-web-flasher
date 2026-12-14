/**
 * Weekly e-mail digest of new guestbook messages for the firmware author (OFF unless configured).
 *
 * Runs every Sunday (netlify/functions/guestbook-digest.mts). If messages were published since the last digest,
 * they are all sent in ONE e-mail (originals, plus a German translation of the others); if there are none, nothing is sent that week. Each message that went out is then
 * marked with `digestSentAt`, so it is never sent again; messages published later go in the next digest.
 *
 * Configuration, only in the site's environment variables (never in the repository):
 *   GUESTBOOK_DIGEST_ENABLED = "true"   master switch, anything else = off
 *   GUESTBOOK_DIGEST_TO                  recipient address
 *   GUESTBOOK_DIGEST_FROM                sender address verified in Brevo
 *   BREVO_API_KEY                        Brevo transactional e-mail API key (free plan: 300 e-mails per day)
 *   DEEPL_API_KEY (optional)             DeepL key: messages not written in German get a German translation
 */
import type { Entry } from "../src/guestbook/model";
import type { GuestbookStore } from "./guestbook";

export interface DigestEnv {
  GUESTBOOK_DIGEST_ENABLED?: string;
  GUESTBOOK_DIGEST_TO?: string;
  GUESTBOOK_DIGEST_FROM?: string;
  BREVO_API_KEY?: string;
  /** Optional: DeepL API key (free plan: 500,000 characters a month). Without it, only the originals are sent. */
  DEEPL_API_KEY?: string;
}

export type DigestOutcome = "disabled" | "nothing_new" | { sent: number; translated: number };

/** A message as it appears in the e-mail: the original, plus a German translation when it is not German. */
export interface DigestItem {
  entry: Entry;
  /** German translation, or undefined when the message is already German or could not be translated. */
  german?: string;
  /** Language detected by the translator (ISO code), when known. */
  source?: string;
}

const SITE = "https://ats-mini-berndt-web-flasher.netlify.app";
const BREVO = "https://api.brevo.com/v3/smtp/email";
const RADIO: Record<string, string> = { v1: "ATS Mini V1", v3: "ATS Mini V3/V3s", v4: "ATS Mini V4", other: "anderes Radio", unknown: "" };

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const br = (s: string) => esc(s).replace(/\n/g, "<br>");

function displayName(code: string, type: "region" | "language"): string {
  if (!code) return "";
  try {
    return new Intl.DisplayNames(["de"], { type }).of(code) ?? code;
  } catch {
    return code;
  }
}

function flag(code: string): string {
  return /^[A-Z]{2}$/.test(code) ? String.fromCodePoint(...[...code].map((c) => 0x1f1e6 + c.charCodeAt(0) - 65)) : "";
}

function meta(e: Entry): string {
  const date = new Intl.DateTimeFormat("de-DE", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(e.createdAt));
  return [e.country ? `${flag(e.country)} ${displayName(e.country, "region")}` : "", RADIO[e.radio], date].filter(Boolean).join(" · ");
}

/** ISO 8601 week number, for the "Woche 50" line. */
export function isoWeek(d: Date): number {
  const t = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  t.setUTCDate(t.getUTCDate() + 4 - (t.getUTCDay() || 7));
  return Math.ceil(((t.getTime() - Date.UTC(t.getUTCFullYear(), 0, 1)) / 86_400_000 + 1) / 7);
}

/**
 * German translations with DeepL (free keys end in ":fx" and use api-free.deepl.com).
 * Messages DeepL detects as German get no translation. Any failure returns no translations: the e-mail still goes out.
 */
export async function translateToGerman(entries: Entry[], apiKey: string | undefined, fetchImpl: typeof fetch = fetch): Promise<DigestItem[]> {
  const plain = entries.map((entry) => ({ entry }));
  if (!apiKey || !entries.length) return plain;
  const host = apiKey.endsWith(":fx") ? "https://api-free.deepl.com" : "https://api.deepl.com";
  try {
    const res = await fetchImpl(`${host}/v2/translate`, {
      method: "POST",
      headers: { Authorization: `DeepL-Auth-Key ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({ text: entries.map((e) => e.message), target_lang: "DE", preserve_formatting: true }),
    });
    if (!res.ok) return plain;
    const body = (await res.json()) as { translations?: { detected_source_language?: string; text?: string }[] };
    const out = body.translations ?? [];
    if (out.length !== entries.length) return plain;
    return entries.map((entry, i) => {
      const source = (out[i]!.detected_source_language ?? "").toLowerCase();
      const text = out[i]!.text ?? "";
      return source === "de" || !text ? { entry, source: source || undefined } : { entry, german: text, source };
    });
  } catch {
    return plain;
  }
}

const FOOT = "Sie erhalten diese Zusammenfassung höchstens einmal pro Woche und nur, wenn es neue Nachrichten gibt. Eine kurze Antwort genügt, um sie abzubestellen.";

/** The e-mail ("postcard" design chosen by Pierre), in German; messages are quoted exactly as published. */
export function buildDigest(items: DigestItem[], now = new Date()): { subject: string; text: string; html: string } {
  const n = items.length;
  const subject = n === 1 ? "Eine neue Nachricht im Gästebuch für Ihre ATS-Mini-Firmware" : `${n} neue Nachrichten im Gästebuch für Ihre ATS-Mini-Firmware`;
  const who = n === 1 ? "hat Ihnen <b>ein Mensch</b>" : `haben Ihnen <b>${n} Menschen</b>`;
  const anyTranslation = items.some((i) => i.german);
  const intro = `diese Woche ${who} im Gästebuch geschrieben. Hier ${n === 1 ? "sind seine Worte" : "sind ihre Worte"}${anyTranslation ? ", im Original und, wo nötig, auf Deutsch übersetzt" : ""}.`;
  const kicker = `Woche ${isoWeek(now)} · ${n === 1 ? "1 neue Nachricht" : `${n} neue Nachrichten`}`;

  const textParts = items.map(({ entry: e, german, source }) => {
    const tr = german ? `\n\nDeutsche Übersetzung${source ? ` (Original: ${displayName(source, "language")})` : ""}:\n${german}` : "";
    return `— ${e.name} (${meta(e)})\n„${e.message}“${tr}`;
  });
  const text = [`Post aus dem Gästebuch — ${kicker}`, `Hallo Herr Berndt,\n${intro.replace(/<\/?b>/g, "")}`, ...textParts, `Alle Nachrichten: ${SITE}/guestbook/?lang=de`, "Mit herzlichen Grüßen\nSam & Pierrot", `--\n${FOOT}`].join("\n\n");

  const cards = items
    .map(({ entry: e, german, source }) => {
      const translation = german
        ? `<tr><td style="padding:6px 20px 18px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td style="padding:10px 14px;background:#fff7ed;border-radius:10px;font-size:14px;line-height:1.5;color:#7c5a3a;font-style:italic">
<span style="font-style:normal;font-size:11px;letter-spacing:.08em;text-transform:uppercase;color:#c2410c">&#127465;&#127466; Deutsche Übersetzung${source ? ` · Original: ${esc(displayName(source, "language"))}` : ""}</span><br>${br(german)}</td></tr></table></td></tr>`
        : `<tr><td style="padding:0 0 10px"></td></tr>`;
      return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:16px;margin:0 0 18px;border:1px solid #f1e4d3">
<tr><td style="padding:18px 20px 6px"><table role="presentation" cellpadding="0" cellspacing="0"><tr>
<td width="42" height="42" style="width:42px;height:42px;border-radius:21px;background:#8b5cf6;color:#ffffff;font-weight:700;text-align:center;font-size:18px;font-family:Arial,sans-serif">${esc([...e.name][0]?.toUpperCase() ?? "?")}</td>
<td style="padding-left:12px;font-family:Arial,sans-serif"><div style="font-weight:700;color:#2b1d12;font-size:16px">${esc(e.name)}</div><div style="font-size:12px;color:#9a7b5f">${esc(meta(e))}</div></td></tr></table></td></tr>
<tr><td style="padding:8px 20px 6px;font-family:Georgia,'Times New Roman',serif;font-size:17px;line-height:1.55;color:#2b1d12">„${br(e.message)}“</td></tr>
${translation}</table>`;
    })
    .join("\n");

  const html = `<!doctype html><html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><title>${esc(subject)}</title></head>
<body style="margin:0;padding:0;background:#f6efe6">
<div style="display:none;max-height:0;overflow:hidden">${esc(items[0] ? `${items[0].entry.name}: ${items[0].entry.message.slice(0, 90)}` : "")}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f6efe6"><tr><td style="padding:28px 12px">
<table role="presentation" width="600" align="center" cellpadding="0" cellspacing="0" style="width:100%;max-width:600px;margin:0 auto;font-family:Arial,Helvetica,sans-serif">
<tr><td style="background:#2a1f4d;border-radius:20px 20px 0 0;padding:0;text-align:center">
<img src="${SITE}/email/guestbook-header.png" width="600" alt="Ein kleines Radio sendet Herzen" style="display:block;width:100%;max-width:600px;height:auto;border:0;border-radius:20px 20px 0 0">
<div style="font-family:Georgia,'Times New Roman',serif;color:#ffffff;font-size:28px;margin:4px 0 2px">Post aus dem Gästebuch</div>
<div style="color:#c4b5fd;font-size:13px;letter-spacing:.12em;text-transform:uppercase;padding:0 0 20px">${esc(kicker)}</div></td></tr>
<tr><td style="background:#fffaf3;border-radius:0 0 20px 20px;padding:24px 22px 10px">
<p style="font-size:16px;line-height:1.6;color:#2b1d12;margin:0 0 22px">Hallo Herr Berndt,<br>${intro}</p>
${cards}
<p style="text-align:center;margin:8px 0 22px"><a href="${SITE}/guestbook/?lang=de" style="display:inline-block;background:#8b5cf6;color:#ffffff;text-decoration:none;padding:12px 22px;border-radius:12px;font-weight:bold">Alle Nachrichten im Gästebuch</a></p>
<p style="font-size:15px;line-height:1.5;color:#2b1d12;margin:0 0 16px">Mit herzlichen Grüßen<br><b>Sam &amp; Pierrot</b></p></td></tr>
<tr><td style="padding:16px 20px;text-align:center;font-size:11px;line-height:1.5;color:#9a7b5f">${esc(FOOT)}</td></tr>
</table></td></tr></table></body></html>`;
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

  const items = await translateToGerman(fresh.map((x) => x.entry), env.DEEPL_API_KEY, fetchImpl);
  const mail = buildDigest(items, now);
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
  return { sent: fresh.length, translated: items.filter((i) => i.german).length };
}
