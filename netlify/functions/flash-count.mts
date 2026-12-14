// Netlify Function: anonymous counter of verified installs. Logic and privacy notes: server/flash-count.ts.
import { getStore } from "@netlify/blobs";
import catalog from "../../firmware/catalog.json" with { type: "json" };
import { handleFlashCount, knownImagesFromCatalog, type CounterStore, type CounterValue } from "../../server/flash-count";

const KEY = "verified-installs";
const knownImages = knownImagesFromCatalog(catalog);

function blobStore(): CounterStore {
  const store = getStore({ name: "flash-counter", consistency: "strong" });
  return {
    async read() {
      const entry = await store.getWithMetadata(KEY, { type: "json" });
      if (!entry) return null;
      return { value: entry.data as CounterValue, etag: entry.etag };
    },
    async write(value, etag) {
      const result = etag ? await store.setJSON(KEY, value, { onlyIfMatch: etag }) : await store.setJSON(KEY, value, { onlyIfNew: true });
      return result.modified;
    },
  };
}

export default async (req: Request): Promise<Response> => {
  try {
    return await handleFlashCount(req, blobStore(), knownImages);
  } catch {
    // Storage unavailable: the page simply does not show the counter.
    return new Response(JSON.stringify({ error: "unavailable" }), {
      status: 503,
      headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" },
    });
  }
};

export const config = { path: "/api/flash-count" };
