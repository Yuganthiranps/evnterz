/* Evnterz service worker: keeps the site usable offline (door check-in at venues with poor signal).
   Same-origin files: network first, fall back to the saved copy. Other hosts (Supabase, payments, images) are not touched. */
const CACHE = 'evnterz-v1';
const CORE = ['/', '/index.html', '/favicon.svg', '/icon-192.png', '/site.webmanifest'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(CORE)).catch(() => {}));
  self.skipWaiting();
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const cdn = url.hostname === 'cdn.jsdelivr.net';
  if (url.origin !== location.origin && !cdn) return;
  if (url.pathname.startsWith('/api/') || url.pathname.startsWith('/__/')) return;
  e.respondWith(
    fetch(req).then((res) => {
      if (res.ok && (res.type === 'basic' || cdn)) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); }
      return res;
    }).catch(() => caches.match(req, { ignoreSearch: req.mode === 'navigate' }).then((r) => r || (req.mode === 'navigate' ? caches.match('/') : undefined)))
  );
});
