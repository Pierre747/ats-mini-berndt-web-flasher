/*
 * Offline mode of the ATS Mini Berndt Web Flasher (service worker).
 *
 * Generated at build time by src/offline/precache.ts: the two placeholders below are replaced with the
 * version of this build and the list of files to keep (the flasher, its documentation and, in hosted mode,
 * the author's verified archives). Once installed, the flasher opens and flashes without any network.
 *
 * - Files of this build are stored together in one cache, so an offline visit always gets a consistent set.
 * - Pages are fetched from the network first (fresh version when online), then from the cache when offline.
 *   Network answers are never written into the cache, so it cannot mix two builds.
 * - The previous build's cache is kept until the next update, so a tab left open during an update still
 *   finds the chip-support files it loads on "Connect".
 * - Nothing else is cached: the guestbook and the install counter simply need the network.
 */
const VERSION = "__VERSION__";
const PRECACHE = __PRECACHE__;
const PREFIX = "ats-flasher-";
const CACHE = PREFIX + VERSION;
const META = PREFIX + "meta";
const NAV_TIMEOUT_MS = 4000;

const scopeUrl = (path) => new URL(path, self.registration.scope).href;

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE);
      // "reload": bypass the HTTP cache so the stored copy is exactly what this build deployed.
      await cache.addAll(PRECACHE.map((path) => new Request(scopeUrl(path), { cache: "reload", credentials: "omit" })));
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const meta = await caches.open(META);
      const prev = await meta.match("current");
      const previous = prev ? await prev.text() : null;
      const keep = new Set([CACHE, META]);
      if (previous && previous !== CACHE) keep.add(previous);
      for (const name of await caches.keys()) {
        if (name.startsWith(PREFIX) && !keep.has(name)) await caches.delete(name);
      }
      await meta.put("current", new Response(CACHE));
      await self.clients.claim();
    })(),
  );
});

/**
 * Cached copy of a page: exact URL without its query (?lang=fr, ?android), then its folder. A page that is
 * not kept offline (the guestbook) sends the visitor to the flasher instead.
 */
async function cachedPage(request) {
  const url = new URL(request.url);
  url.search = "";
  url.hash = "";
  const candidates = [url.href];
  if (url.pathname.endsWith("/index.html")) candidates.push(url.href.slice(0, -"index.html".length));
  else if (!url.pathname.endsWith("/")) candidates.push(url.href + "/");
  for (const c of candidates) {
    const hit = await caches.match(c);
    if (hit) return hit;
  }
  const home = scopeUrl("./");
  if (url.href !== home && (await caches.match(home))) return Response.redirect(home, 302);
  return undefined;
}

async function networkWithTimeout(request, ms) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), ms);
  try {
    return await fetch(request, { signal: ctrl.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function page(request) {
  try {
    const res = await networkWithTimeout(request, NAV_TIMEOUT_MS);
    if (res.ok || res.status === 304) return res;
    return (await cachedPage(request)) ?? res;
  } catch {
    const hit = await cachedPage(request);
    if (hit) return hit;
    return new Response("Offline", { status: 503, headers: { "Content-Type": "text/plain" } });
  }
}

async function file(request) {
  const hit = await caches.match(request.url, { ignoreSearch: false });
  return hit ?? fetch(request);
}

// The page asks whether the build it runs is the one this worker stores (see src/ui/offline.ts):
// if not, a newer flasher has just been downloaded and the page offers to reload.
self.addEventListener("message", (event) => {
  const data = event.data;
  if (!data || data.type !== "is-current" || typeof data.url !== "string" || !event.ports[0]) return;
  event.ports[0].postMessage({ current: PRECACHE.some((path) => scopeUrl(path) === data.url) });
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin || !url.href.startsWith(self.registration.scope)) return;
  if (request.mode === "navigate") event.respondWith(page(request));
  else event.respondWith(file(request));
});
