// Service worker: uygulamayı çevrimdışı çalıştırır.
//
// Strateji "önce önbellek, arkada yenile" (stale-while-revalidate): açılış anında ağ beklenmez,
// yeni sürüm ve yeni sorular bir sonraki açılışta görünür. İlerleme localStorage'dadır, buradan etkilenmez.

const CACHE = 'memory-garden-v1';

const SHELL = [
  './',
  'index.html',
  'manifest.webmanifest',
  'css/app.css',
  'js/app.js',
  'js/check.js',
  'js/content.js',
  'js/dom.js',
  'js/games.js',
  'js/i18n.js',
  'js/ics.js',
  'js/plants.js',
  'js/session.js',
  'js/srs.js',
  'js/store.js',
  'content/index.json',
  'icons/icon.svg',
  'icons/icon-192.png',
  'fonts/fraunces-latin-wght-normal.woff2',
  'fonts/fraunces-latin-ext-wght-normal.woff2',
  'fonts/atkinson-hyperlegible-next-latin-400-normal.woff2',
  'fonts/atkinson-hyperlegible-next-latin-ext-400-normal.woff2',
  'fonts/atkinson-hyperlegible-next-latin-700-normal.woff2',
  'fonts/atkinson-hyperlegible-next-latin-ext-700-normal.woff2',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(SHELL))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;

  event.respondWith(
    caches.open(CACHE).then(async (cache) => {
      const cached = await cache.match(request, { ignoreSearch: request.mode === 'navigate' });
      const fresh = fetch(request)
        .then((response) => {
          if (response.ok) cache.put(request, response.clone());
          return response;
        })
        .catch(() => cached);
      return cached ?? fresh;
    }),
  );
});
