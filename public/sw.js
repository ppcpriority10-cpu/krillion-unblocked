/* Minimal service worker (Phase 3, item 16) — offline support for
 * the shell and the daily game only.
 *
 * - Install: precache the home page and the flagship daily game.
 * - Fetch: navigations are network-first with a cache fallback, so a
 *   played-once page still opens offline; same-origin static assets
 *   (/_next/static/*, /sprites/*, /og/*, /icons/*) are cache-first.
 * - Answer files (/answers/*.json) are NEVER cached here: they are
 *   the game's live data and are fetched on demand by the game code.
 *   (The plan's "do not cache answers pages" rule — there are no
 *   answers pages on this site, and the per-prompt answer JSON stays
 *   network-only too.)
 * - Old caches are deleted on activate. Version the cache name on
 *   every deploy that changes the shell.
 */
const CACHE = "krillion-shell-v1";
const PRECACHE = ["/", "/krillion-unblocked"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(PRECACHE))
      .catch(() => undefined)
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  if (event.request.method !== "GET" || url.origin !== self.location.origin) {
    return;
  }
  // Never cache per-prompt answer data.
  if (url.pathname.startsWith("/answers/")) return;

  const isStatic =
    url.pathname.startsWith("/_next/static/") ||
    url.pathname.startsWith("/sprites/") ||
    url.pathname.startsWith("/og/") ||
    url.pathname.startsWith("/icons/");

  if (isStatic) {
    // Cache-first for versioned/static assets.
    event.respondWith(
      caches.match(event.request).then(
        (hit) =>
          hit ||
          fetch(event.request).then((res) => {
            if (res.ok) {
              const copy = res.clone();
              caches.open(CACHE).then((c) => c.put(event.request, copy));
            }
            return res;
          })
      )
    );
    return;
  }

  if (event.request.mode === "navigate") {
    // Network-first for pages, cache fallback when offline.
    event.respondWith(
      fetch(event.request)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(CACHE).then((c) => c.put(event.request, copy));
          }
          return res;
        })
        .catch(() => caches.match(event.request).then((hit) => hit || caches.match("/")))
    );
  }
});
