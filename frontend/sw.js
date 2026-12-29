/* Offline support. App files: network first, cache as backup. Fonts and face model: cache first.
   API calls and YouTube are never cached. No personal data is ever put in these caches. */
const SHELL = 'eam-shell-v13';
const ASSETS = 'eam-assets-v1';

const FILES = [
  './', 'index.html', 'offline.html', 'styles.css', 'manifest.webmanifest',
  'icons/icon-192.png', 'icons/icon-512.png',
  ...['app', 'a11y', 'api', 'auth', 'card', 'checkin', 'config', 'deepface', 'moods', 'player', 'pwa', 'recommend', 'safety', 'shell', 'songs', 'store', 'sync', 'ui', 'voice'].map(n => `js/${n}.js`),
  ...['about', 'calm', 'chat', 'home', 'insights', 'journal', 'login', 'music', 'privacy', 'profile', 'scan', 'streak', 'welcome'].map(n => `js/views/${n}.js`),
];
const ASSET_HOSTS = ['fonts.googleapis.com', 'fonts.gstatic.com', 'cdn.jsdelivr.net', 'www.gstatic.com'];

const fromCdn = url => fetch(url, { mode: 'cors', credentials: 'omit' });

/* Save the fonts at install time, so icons still show on the first offline visit. */
async function cacheFonts() {
  const cache = await caches.open(ASSETS);
  const page = await (await fetch('index.html')).text();
  const sheets = [...page.matchAll(/href="(https:\/\/fonts\.googleapis\.com\/css2[^"]+)"/g)].map(m => m[1].replace(/&amp;/g, '&'));
  await Promise.all(sheets.map(async sheet => {
    const res = await fromCdn(sheet);
    if (!res.ok) return;
    const css = await res.clone().text();
    await cache.put(sheet, res);
    await Promise.all([...css.matchAll(/url\((https:[^)]+)\)/g)].map(async ([, font]) => {
      const file = await fromCdn(font);
      if (file.ok) await cache.put(font, file);
    }));
  }));
}

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    await (await caches.open(SHELL)).addAll(FILES);
    await cacheFonts().catch(() => {});
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const old = (await caches.keys()).filter(k => k.startsWith('eam-') && k !== SHELL && k !== ASSETS);
    await Promise.all(old.map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});

async function networkFirst(request) {
  const cache = await caches.open(SHELL);
  try {
    const res = await fetch(request);
    if (res.ok) await cache.put(request, res.clone());
    return res;
  } catch (err) {
    const hit = await cache.match(request, { ignoreSearch: true });
    if (hit) return hit;
    if (request.mode === 'navigate') return cache.match('offline.html');
    throw err;
  }
}

async function cacheFirst(request) {
  const cache = await caches.open(ASSETS);
  const hit = await cache.match(request.url);
  if (hit) return hit;
  const res = await fromCdn(request.url);
  if (res.ok) await cache.put(request.url, res.clone());
  return res;
}

self.addEventListener('fetch', event => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin === location.origin) {
    if (url.pathname.includes('/models/')) event.respondWith(cacheFirst(request)); // large and unchanging
    else if (!url.pathname.includes('/api/')) event.respondWith(networkFirst(request));
  } else if (ASSET_HOSTS.includes(url.hostname)) {
    event.respondWith(cacheFirst(request));
  }
});
