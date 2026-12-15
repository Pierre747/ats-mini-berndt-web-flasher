/**
 * Offline kit build (`npm run kit`, Vite mode "kit"): the whole flasher in one HTML file, with the author's
 * verified archives embedded (his permission of 2026-12-15). It opens from a USB stick (file://) or inside
 * the Android app, with no network: links to the documentation and the guestbook point to the website,
 * and nothing is sent anywhere (no install counter, no service worker).
 */
export const IS_KIT = import.meta.env.MODE === "kit";

/** The public website, used for links that make no sense inside a single offline file. */
export const SITE_URL = "https://ats-mini-berndt-web-flasher.netlify.app/";

/** A site-relative link ("./documentation/") as it must be written in this build. */
export function siteLink(path: string, kit = IS_KIT): string {
  return kit ? new URL(path, SITE_URL).href : path;
}

/** Element id of an embedded archive: <script type="application/octet-stream" id="…">base64</script>. */
export function embeddedId(hostedPath: string): string {
  return `fw:${hostedPath}`;
}

/** The embedded copy of an archive, if this page carries one (kit build only). */
export function embeddedArchive(hostedPath: string, doc: Pick<Document, "getElementById"> | undefined = globalThis.document): Uint8Array | null {
  const el = doc?.getElementById(embeddedId(hostedPath));
  if (!el || el.getAttribute("type") !== "application/octet-stream") return null;
  const b64 = (el.textContent ?? "").replace(/\s+/g, "");
  if (!b64) return null;
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}
