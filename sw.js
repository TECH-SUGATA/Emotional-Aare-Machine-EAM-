/* The app moved to frontend/, which has its own service worker. This one replaces the old worker here,
   so an app installed from the old address still opens the redirect page when offline. */
const CACHE = 'mirror-redirect';
self.addEventListener('install', event => event.waitUntil(
  caches.open(CACHE).then(c => c.addAll(['./', 'index.html'])).then(() => self.skipWaiting())));
self.addEventListener('activate', event => event.waitUntil(self.clients.claim()));
self.addEventListener('fetch', event => {
  const path = new URL(event.request.url).pathname;
  const here = new URL('./', self.location).pathname;
  if (event.request.mode !== 'navigate' || (path !== here && path !== here + 'index.html')) return;
  event.respondWith(fetch(event.request).catch(() => caches.match(here, { ignoreSearch: true })));
});
