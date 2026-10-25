/* Ward 13 service worker: keeps the app (and the SOS screen) available offline.
   Network-first for our own files so updates show immediately; cache as fallback. External APIs are never cached here. */
const CACHE = 'ward13-v12';
const CORE = ['./', './index.html', './css/bootstrap.min.css', './css/all.min.css', './css/style.css', './css/ward13.css',
  './vendor/fonts/fonts.css', './vendor/leaflet/leaflet.css', './vendor/leaflet/leaflet.js', './vendor/qrcode.js',
  './js/i18n.js', './js/main.js', './js/chart.umd.min.js', './js/config.js', './js/tunisia.js', './js/engine.js', './js/api.js', './js/ai.js', './js/nurse.js', './js/app.js', './js/sos.js'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith(fetch(e.request).then(r => { const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); return r; })
    .catch(() => caches.match(e.request, { ignoreSearch: true })));
});
