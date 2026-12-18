/* Offline fallback only. Nothing signed in is cached here. */
const cacheName = "salespilot-public-offline-v1";
const offlinePage = "/sp-offline.html";
self.addEventListener("install", event => {
  event.waitUntil(caches.open(cacheName).then(cache => cache.add(offlinePage)));
});
self.addEventListener("activate", event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys
    .filter(key => key.startsWith("salespilot-public-offline-") && key !== cacheName)
    .map(key => caches.delete(key)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", event => {
  const { request } = event;
  const url = new URL(request.url);
  const paths = ["/", "/dashboard", "/dashboard/pilot"];
  if (request.method !== "GET" || request.mode !== "navigate" || url.origin !== self.location.origin ||
      !paths.includes(url.pathname)) return;
  event.respondWith(fetch(request, {cache:"no-store"}).catch(async () => (
    (await caches.match(offlinePage, {cacheName})) ??
    new Response("SalesPilot is offline. Reconnect and retry.", {status:503})
  )));
});
