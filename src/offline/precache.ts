/**
 * Offline mode, build side: which files of dist/ the service worker keeps, and the generated sw.js.
 *
 * Used by the Vite build (vite.config.ts) once every file, including public/ (documentation and the
 * author's verified archives in hosted mode), has been written to dist/. See src/offline/sw.template.js.
 */

/** Files never stored for offline use: source maps, pages that need the network anyway, crawler files. */
const EXCLUDE: readonly RegExp[] = [
  /\.map$/,
  /^guestbook\//, // the guestbook reads and posts messages online
  /^email\//, // images of the weekly e-mail, not used by the pages
  /^robots\.txt$/,
  /^releases\.atom$/,
  /^sw\.js$/,
  /^_headers$/,
  /^_redirects$/,
  /(^|\/)\./, // hidden files
];

/** True when this dist/ file (path relative to dist/, with "/" separators) must be available offline. */
export function shouldPrecache(path: string): boolean {
  return !EXCLUDE.some((re) => re.test(path));
}

/** The URL the pages use for a file: "index.html" files are requested as their folder ("./", "documentation/"). */
export function precacheUrl(path: string): string {
  if (path === "index.html") return "./";
  if (path.endsWith("/index.html")) return path.slice(0, -"index.html".length);
  return path;
}

export interface DistFile {
  path: string;
  sha256: string;
}

/**
 * The sorted list of URLs to keep and a version that changes whenever any kept file (or `template`, the
 * service worker's own code) changes, so that browsers pick up every new deploy in a fresh cache.
 */
export function buildPrecache(
  files: readonly DistFile[],
  hash: (text: string) => string,
  template = "",
): { version: string; urls: string[] } {
  const kept = files.filter((f) => shouldPrecache(f.path)).sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0));
  const version = hash([hash(template), ...kept.map((f) => `${f.path} ${f.sha256}`)].join("\n")).slice(0, 16);
  return { version, urls: kept.map((f) => precacheUrl(f.path)) };
}

/** Fills the service worker template with this build's version and file list. */
export function renderServiceWorker(template: string, version: string, urls: readonly string[]): string {
  if (!/^[0-9a-f]+$/.test(version)) throw new Error(`invalid offline version ${version}`);
  return template.replace("__VERSION__", version).replace("__PRECACHE__", JSON.stringify(urls, null, 2));
}
