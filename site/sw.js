// Service worker: makes the site installable and fully usable offline.
// scripts/build.mjs fills VERSION and FILES for the deployed copy; in development (site/ served directly) the list is
// empty and pages are cached as you visit them.
const VERSION = "dev";
const FILES = [];
const CACHE = "parallel-" + VERSION;
const NET_WAIT = 3500;   // ms a page may wait for the network before the saved copy is shown (slow or flaky mobile data)

// Download the files one by one (not cache.addAll, which throws everything away when a single request fails on a
// shaky connection); a second pass retries what failed. Reports progress to open pages.
async function fill(cache, report) {
  const have = new Set((await cache.keys()).map((r) => r.url));
  const todo = FILES.filter((f) => !have.has(new URL(f, self.location).href));
  let done = FILES.length - todo.length;
  for (let pass = 0; pass < 2 && todo.length; pass++) {
    for (const f of [...todo]) {
      try {
        const res = await fetch(f, { cache: "reload" });
        if (!res.ok) continue;
        await cache.put(f, res);
        todo.splice(todo.indexOf(f), 1);
        done++;
        if (report && (done % 8 === 0 || done === FILES.length)) report(done);
      } catch { /* offline or dropped: retried in the next pass or on the next visit */ }
    }
  }
  return { done, total: FILES.length };
}

async function broadcast(msg) {
  for (const c of await self.clients.matchAll({ includeUncontrolled: true })) c.postMessage(msg);
}

self.addEventListener("install", (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    const r = await fill(cache, (done) => broadcast({ type: "progress", done, total: FILES.length }));
    // Activate only a complete copy, so an older complete copy is never replaced by a partial one.
    if (r.done < r.total) throw new Error(`offline copy incomplete: ${r.done}/${r.total}`);
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", (event) => {
  // A new deploy has a new VERSION: drop the old copies.
  event.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k.startsWith("parallel-") && k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

// Pages ask how much of the site is saved, or ask to download what is missing.
self.addEventListener("message", (event) => {
  const type = event.data && event.data.type;
  if (type !== "status" && type !== "fill") return;
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    const r = type === "fill"
      ? await fill(cache, (done) => broadcast({ type: "progress", done, total: FILES.length }))
      : { done: FILES.filter(Boolean).length - (await missing(cache)), total: FILES.length };
    await broadcast({ type: "status", ...r, version: VERSION });
  })());
});

async function missing(cache) {
  const have = new Set((await cache.keys()).map((r) => r.url));
  return FILES.filter((f) => !have.has(new URL(f, self.location).href)).length;
}

// The saved copy of a page: exact URL, then a folder's index.html (en/ → en/index.html).
async function savedPage(cache, req) {
  const url = new URL(req.url);
  url.hash = "";
  return (await cache.match(url.href, { ignoreSearch: true }))
    || (url.pathname.endsWith("/") ? await cache.match(url.href + "index.html", { ignoreSearch: true }) : undefined)
    || (await cache.match(url.href + "/index.html", { ignoreSearch: true }));
}

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET" || new URL(req.url).origin !== self.location.origin) return;   // e.g. the local code runner
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    if (req.mode === "navigate") {
      // Pages: the network when it answers quickly (fresh content), otherwise the saved copy.
      const net = fetch(req).then((res) => {
        if (res.ok && !res.redirected) cache.put(req.url.split("#")[0], res.clone());
        return res;
      });
      const saved = await savedPage(cache, req);
      // Not a saved page (a renamed or unknown address): the network's answer, its 404 page included, which forwards
      // renamed pages; offline, the home page.
      if (!saved) return net.catch(async () => (await cache.match(new URL("index.html", self.location).href)) || Response.error());
      const timer = new Promise((ok) => setTimeout(() => ok(null), NET_WAIT));
      try {
        const res = await Promise.race([net, timer]);
        if (res && (res.ok || res.status === 404)) return res;
      } catch { /* offline */ }
      event.waitUntil(net.catch(() => null));   // let a slow download still refresh the saved copy
      return saved;
    }
    // Scripts, styles, images, programs: the saved copy first (instant, offline), otherwise the network.
    const hit = await cache.match(req, { ignoreSearch: true });
    if (hit) return hit;
    const res = await fetch(req);
    if (res.ok) cache.put(req, res.clone());
    return res;
  })());
});
