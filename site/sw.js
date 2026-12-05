// Service worker: makes the site installable and fully usable offline.
// scripts/build.mjs fills VERSION and FILES for the deployed copy; in development (site/ served directly) the list is
// empty and pages are cached as you visit them.
const VERSION = "dev";
const FILES = [];
const CACHE = "parallel-" + VERSION;

self.addEventListener("install", (event) => {
  // Download every page, script, style, image and program once, so the whole site works without a connection.
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  // A new deploy has a new VERSION: drop the old copies.
  event.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k.startsWith("parallel-") && k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET" || new URL(req.url).origin !== self.location.origin) return;   // e.g. the local code runner
  const isPage = req.mode === "navigate";
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    if (isPage) {
      // Pages: try the network first (fresh content when online), fall back to the saved copy.
      try {
        const res = await fetch(req);
        if (res.ok) cache.put(req, res.clone());
        return res;
      } catch {
        return (await cache.match(req, { ignoreSearch: true })) || (await cache.match("index.html")) || Response.error();
      }
    }
    // Scripts, styles, images, programs: the saved copy first (instant, offline), otherwise the network.
    const hit = await cache.match(req, { ignoreSearch: true });
    if (hit) return hit;
    const res = await fetch(req);
    if (res.ok) cache.put(req, res.clone());
    return res;
  })());
});
