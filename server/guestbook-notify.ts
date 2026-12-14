/**
 * Alerts the moderator when guestbook messages are waiting for review (netlify/functions/guestbook-notify.mts).
 *
 * Runs every 15 minutes. Messages waiting since the last run are announced in ONE alert per channel, then marked with
 * `notifiedAt` so they are never announced twice; a quarter of an hour with nothing new sends nothing.
 *
 * Channels, each on only when its environment variables are set (never in the repository):
 *   E-mail through Brevo:     GUESTBOOK_NOTIFY_TO (the moderator's address, also used as the sender, so it must be
 *                             verified in Brevo) and BREVO_API_KEY.
 *   Phone push through ntfy:  GUESTBOOK_NTFY_TOPIC (a long random topic name, as private as a password);
 *                             optional GUESTBOOK_NTFY_SERVER (default https://ntfy.sh).
 * The alert shows the name and the start of each message, which are not public yet: keep the topic secret.
 */
import type { Entry } from "../src/guestbook/model";
import type { GuestbookStore } from "./guestbook";

export interface NotifyEnv {
  GUESTBOOK_NOTIFY_TO?: string;
  BREVO_API_KEY?: string;
  GUESTBOOK_NTFY_TOPIC?: string;
  GUESTBOOK_NTFY_SERVER?: string;
}

export type NotifyOutcome = "disabled" | "nothing_new" | { notified: number; channels: string[] };

const ADMIN = "https://ats-mini-berndt-web-flasher.netlify.app/guestbook/admin/";
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const preview = (s: string, n = 120) => (s.length > n ? `${s.slice(0, n).trimEnd()}…` : s).replace(/\s+/g, " ");

export function alertText(entries: Entry[]): { title: string; lines: string[] } {
  const n = entries.length;
  return {
    title: n === 1 ? "Livre d'or : 1 message à valider" : `Livre d'or : ${n} messages à valider`,
    lines: entries.map((e) => `${e.name}${e.country ? ` (${e.country})` : ""}${e.flags?.length ? ` [${e.flags.join(", ")}]` : ""} : ${preview(e.message)}`),
  };
}

async function sendEmail(entries: Entry[], env: NotifyEnv, fetchImpl: typeof fetch): Promise<void> {
  const { title, lines } = alertText(entries);
  const html = `<div style="font-family:Arial,sans-serif;line-height:1.5;color:#17122b;max-width:560px">
<p style="font-size:16px"><b>${esc(title)}</b></p>
<ul>${lines.map((l) => `<li style="margin:6px 0">${esc(l)}</li>`).join("")}</ul>
<p><a href="${ADMIN}" style="display:inline-block;background:#8b5cf6;color:#fff;text-decoration:none;padding:10px 18px;border-radius:10px;font-weight:bold">Ouvrir la modération</a></p>
<p style="color:#5d5579;font-size:12px">Alerte automatique du livre d'or, au plus une par quart d'heure.</p></div>`;
  const res = await fetchImpl("https://api.brevo.com/v3/smtp/email", {
    method: "POST",
    headers: { "api-key": env.BREVO_API_KEY!, "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({
      sender: { name: "Livre d'or ATS Mini", email: env.GUESTBOOK_NOTIFY_TO },
      to: [{ email: env.GUESTBOOK_NOTIFY_TO }],
      subject: title,
      textContent: `${title}\n\n${lines.map((l) => `- ${l}`).join("\n")}\n\nModération : ${ADMIN}`,
      htmlContent: html,
    }),
  });
  if (!res.ok) throw new Error(`Brevo answered HTTP ${res.status}`);
}

async function sendPush(entries: Entry[], env: NotifyEnv, fetchImpl: typeof fetch): Promise<void> {
  const { title, lines } = alertText(entries);
  const server = (env.GUESTBOOK_NTFY_SERVER || "https://ntfy.sh").replace(/\/+$/, "");
  const res = await fetchImpl(server, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ topic: env.GUESTBOOK_NTFY_TOPIC, title, message: lines.join("\n"), click: ADMIN, tags: ["love_letter"], priority: 4 }),
  });
  if (!res.ok) throw new Error(`ntfy answered HTTP ${res.status}`);
}

export async function runNotify(store: GuestbookStore, env: NotifyEnv, fetchImpl: typeof fetch = fetch, now = new Date()): Promise<NotifyOutcome> {
  const email = Boolean(env.GUESTBOOK_NOTIFY_TO && env.BREVO_API_KEY);
  const push = Boolean(env.GUESTBOOK_NTFY_TOPIC && env.GUESTBOOK_NTFY_TOPIC.length >= 12);
  if (!email && !push) return "disabled";

  const keys = await store.list("pending/");
  const waiting = (await Promise.all(keys.map(async (key) => ({ key, entry: await store.get<Entry>(key) }))))
    .filter((x): x is { key: string; entry: Entry } => Boolean(x.entry) && !x.entry!.notifiedAt)
    .sort((a, b) => a.entry.createdAt.localeCompare(b.entry.createdAt));
  if (!waiting.length) return "nothing_new";

  const entries = waiting.map((x) => x.entry);
  const channels: string[] = [];
  const errors: string[] = [];
  for (const [name, on, send] of [
    ["email", email, sendEmail],
    ["push", push, sendPush],
  ] as const) {
    if (!on) continue;
    try {
      await send(entries, env, fetchImpl);
      channels.push(name);
    } catch (e) {
      errors.push(`${name}: ${e instanceof Error ? e.message : String(e)}`);
    }
  }
  // Mark only if at least one alert went out; otherwise the next run tries again.
  if (!channels.length) throw new Error(`No alert could be sent (${errors.join("; ")})`);
  const stamp = now.toISOString();
  for (const { key, entry } of waiting) {
    // Re-read: the message may have been approved or rejected meanwhile.
    if (await store.get<Entry>(key)) await store.set(key, { ...entry, notifiedAt: stamp });
  }
  return { notified: entries.length, channels };
}
