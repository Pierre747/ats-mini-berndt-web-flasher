// Netlify Function: public side of the guestbook (list, challenge, submit). Logic and privacy notes: server/guestbook.ts.
import { handleGuestbook } from "../../server/guestbook";
import { blobGuestbookStore } from "../../server/guestbook-blobs";

export default async (req: Request, context: { ip?: string }): Promise<Response> => {
  try {
    return await handleGuestbook(req, blobGuestbookStore(), { ip: context.ip ?? "" });
  } catch {
    return new Response(JSON.stringify({ error: "unavailable" }), {
      status: 503,
      headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" },
    });
  }
};

export const config = { path: ["/api/guestbook", "/api/guestbook/challenge"] };
