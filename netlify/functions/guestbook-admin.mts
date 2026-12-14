// Netlify Function: guestbook moderation (list waiting messages, approve, reject, remove).
// Only works once the GUESTBOOK_ADMIN_TOKEN environment variable is set on the site. See server/guestbook.ts.
import { handleAdmin } from "../../server/guestbook";
import { blobGuestbookStore } from "../../server/guestbook-blobs";

export default async (req: Request): Promise<Response> => {
  try {
    return await handleAdmin(req, blobGuestbookStore(), process.env.GUESTBOOK_ADMIN_TOKEN);
  } catch {
    return new Response(JSON.stringify({ error: "unavailable" }), {
      status: 503,
      headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" },
    });
  }
};

export const config = { path: "/api/guestbook/admin" };
