// Netlify Scheduled Function: weekly e-mail digest of new guestbook messages (Sundays 17:00 UTC).
// Does nothing unless GUESTBOOK_DIGEST_ENABLED=true and the other variables are set. See server/guestbook-digest.ts.
import { runDigest } from "../../server/guestbook-digest";
import { blobGuestbookStore } from "../../server/guestbook-blobs";

export default async (): Promise<Response> => {
  const outcome = await runDigest(blobGuestbookStore(), process.env);
  console.log(`Guestbook digest: ${typeof outcome === "string" ? outcome : `${outcome.sent} message(s) sent, ${outcome.translated} translated`}`);
  return new Response(null, { status: 204 });
};

export const config = { schedule: "0 17 * * 0" };
