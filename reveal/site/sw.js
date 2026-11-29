// Offline cache for the reveal screen. Never caches /api/ (live data stays live).
const CACHE = 'reveal-51384c78da';
const CORE = ["./", "assets/art/birdSit.webp", "assets/art/birdStand.webp", "assets/art/cup.webp", "assets/art/flying.webp", "assets/art/hands.webp", "assets/fonts/balooAr.woff2", "assets/fonts/balooLat.woff2", "assets/fonts/lalezarAr.woff2", "assets/fonts/lalezarLat.woff2", "index.html"];
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(CORE)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin || url.pathname.startsWith('/api/')) return;
  if (e.request.mode === 'navigate') {
    // network first (fresh page when online), cached page when offline
    e.respondWith(fetch(e.request).then((r) => {
      const copy = r.clone(); caches.open(CACHE).then((c) => c.put('./', copy)); return r;
    }).catch(() => caches.match('./')));
    return;
  }
  e.respondWith(caches.match(e.request).then((hit) => hit || fetch(e.request)));
});
