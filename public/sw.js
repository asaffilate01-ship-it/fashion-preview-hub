const CACHE = "kalethon-shell-v2";
const PRECACHE = ["/offline", "/favicon.svg", "/apple-touch-icon.png", "/kalethon-mark.svg"];
const publicNavigation = (path) => path === "/" || /^\/(divisions|collections|products|sport|journal|search|measurements|delivery-to)(\/|$)/.test(path);
const shellAsset = (path) => PRECACHE.includes(path) && path !== "/offline";

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(PRECACHE)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  // Purge the previous broad page cache, without deleting unrelated app caches.
  event.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((key) => key.startsWith("kalethon-shell-") && key !== CACHE).map((key) => caches.delete(key)))).then(() => self.clients.claim()));
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin || url.search || request.headers.has("authorization")) return;

  // Network-only for dynamic, transactional and private pages. Never persist
  // HTML, quotes, proofs, try-on data, API responses or user-specific assets.
  if (request.mode === "navigate" && publicNavigation(url.pathname)) {
    event.respondWith(fetch(request).catch(async () => (await caches.match("/offline", { cacheName: CACHE })) || new Response("Offline", { status: 503 })));
    return;
  }
  if (shellAsset(url.pathname) && request.destination === "image") {
    event.respondWith(caches.match(request, { cacheName: CACHE }).then((cached) => cached || fetch(request)));
  }
});
