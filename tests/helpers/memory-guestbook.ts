import type { GuestbookStore } from "../../server/guestbook";

/** In-memory guestbook storage for tests and the local preview server. */
export function memoryGuestbook(): GuestbookStore & { data: Map<string, unknown> } {
  const data = new Map<string, unknown>();
  return {
    data,
    async get<T>(key: string) {
      return data.has(key) ? (structuredClone(data.get(key)) as T) : null;
    },
    async set(key, value) {
      data.set(key, structuredClone(value));
    },
    async setIfNew(key, value) {
      if (data.has(key)) return false;
      data.set(key, structuredClone(value));
      return true;
    },
    async delete(key) {
      data.delete(key);
    },
    async list(prefix) {
      return [...data.keys()].filter((k) => k.startsWith(prefix)).sort();
    },
  };
}
