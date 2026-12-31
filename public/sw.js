const CACHE_NAME = 'pixstudio-v4';
const PRECACHE_FILES = [
  './',
  './index.html',
  './home',
  './home.html',
  './home-v2.html',
  './editor',
  './editor.html',
  './editor-v2.html',
  './store.js',
  './manifest.webmanifest',
  './icon-192.png',
  './icon-512.png'
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => cache.addAll(PRECACHE_FILES.map(url => new Request(url, { cache: 'reload' })))
        .catch(() => cache.addAll(['./', './index.html', './store.js', './manifest.webmanifest', './icon-192.png', './icon-512.png'])))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(key => key !== CACHE_NAME).map(key => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const { request } = event;
  const url = new URL(request.url);

  if (request.method !== 'GET' || url.origin !== self.location.origin) return;

  // Navigation requests: network-first with fallback to cached route, then index.html
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then(response => {
          if (response.ok && !url.search) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then(cache => cache.put(request, copy));
          }
          return response;
        })
        .catch(async () => {
          const cached = await caches.match(request, { ignoreSearch: true });
          if (cached) return cached;
          if (url.pathname.endsWith('/home')) return (await caches.match('./home.html')) || (await caches.match('./home-v2.html')) || caches.match('./index.html');
          if (url.pathname.endsWith('/editor')) return (await caches.match('./editor.html')) || (await caches.match('./editor-v2.html')) || caches.match('./index.html');
          return caches.match('./index.html');
        })
    );
    return;
  }

  // Static assets: stale-while-revalidate
  event.respondWith(
    caches.match(request, { ignoreSearch: true }).then(cached => {
      const networkFetch = fetch(request)
        .then(response => {
          if (response.ok && !url.search) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then(cache => cache.put(request, copy));
          }
          return response;
        })
        .catch(() => cached);

      return cached || networkFetch;
    })
  );
});
