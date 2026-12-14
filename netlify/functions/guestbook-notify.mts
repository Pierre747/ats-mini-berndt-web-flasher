// Netlify Scheduled Function: alert every 15 minutes to the moderator when guestbook messages are waiting for review.
// Does nothing unless GUESTBOOK_NOTIFY_TO + BREVO_API_KEY (e-mail) or GUESTBOOK_NTFY_TOPIC (phone) are set.
// See server/guestbook-notify.ts.
import { runNotify } from "../../server/guestbook-notify";
import { blobGuestbookStore } from "../../server/guestbook-blobs";

export default async (): Promise<Response> => {
  const outcome = await runNotify(blobGuestbookStore(), process.env);
  console.log(`Guestbook alert: ${typeof outcome === "string" ? outcome : `${outcome.notified} message(s) announced by ${outcome.channels.join(" + ")}`}`);
  return new Response(null, { status: 204 });
};

export const config = { schedule: "*/15 * * * *" };
