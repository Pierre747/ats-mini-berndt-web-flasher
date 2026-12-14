// Netlify Blobs implementation of the guestbook storage (store "guestbook", strong consistency).
import { getStore } from "@netlify/blobs";
import type { GuestbookStore } from "./guestbook";

export function blobGuestbookStore(): GuestbookStore {
  const store = getStore({ name: "guestbook", consistency: "strong" });
  return {
    async get<T>(key: string) {
      return ((await store.get(key, { type: "json" })) as T | null) ?? null;
    },
    async set(key, value) {
      await store.setJSON(key, value);
    },
    async setIfNew(key, value) {
      return (await store.setJSON(key, value, { onlyIfNew: true })).modified;
    },
    async delete(key) {
      await store.delete(key);
    },
    async list(prefix) {
      const { blobs } = await store.list({ prefix });
      return blobs.map((b) => b.key);
    },
  };
}
