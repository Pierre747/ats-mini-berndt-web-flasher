/**
 * "New version since your last flash" badge.
 *
 * After a verified install of a catalogued build, the browser keeps a tiny note in its own localStorage:
 * which build was installed and its build date. On a later visit, if the flasher now offers a newer build
 * of that variant, a discreet badge says so. The note never leaves the browser: no cookie, nothing sent,
 * and clearing the site data removes it.
 */
import { releaseToOffer, type Catalog, type KnownBinary, type Release, type Variant } from "../firmware/catalog";

export const LAST_FLASH_KEY = "ats-flasher.last-flash";

export interface LastFlash {
  variant: string;
  release: string;
  buildDate: string;
}

type Store = Pick<Storage, "getItem" | "setItem">;

function defaultStore(): Store | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

/** Remembers a verified install. Unknown files (not in the catalogue) are not remembered. */
export function rememberFlash(known: KnownBinary | undefined, store: Store | null = defaultStore()): void {
  if (!known || !store) return;
  const note: LastFlash = { variant: known.variant.id, release: known.release.id, buildDate: known.release.buildDate };
  try {
    store.setItem(LAST_FLASH_KEY, JSON.stringify(note));
  } catch {
    /* storage full or blocked: the badge is simply not shown later */
  }
}

export function readLastFlash(store: Store | null = defaultStore()): LastFlash | null {
  try {
    const raw = store?.getItem(LAST_FLASH_KEY);
    if (!raw) return null;
    const v = JSON.parse(raw) as Partial<LastFlash>;
    if (typeof v.variant !== "string" || typeof v.release !== "string" || typeof v.buildDate !== "string") return null;
    return { variant: v.variant, release: v.release, buildDate: v.buildDate };
  } catch {
    return null;
  }
}

/** The newer build now offered for the variant installed last time, if any. */
export function newVersionSince(c: Catalog, last: LastFlash | null): { variant: Variant; release: Release } | null {
  if (!last) return null;
  const variant = c.variants.find((v) => v.id === last.variant);
  const release = variant && releaseToOffer(variant);
  if (!variant || !release || release.status === "detected") return null;
  if (release.id === last.release || release.buildDate <= last.buildDate) return null;
  return { variant, release };
}
