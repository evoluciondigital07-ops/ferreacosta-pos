const CACHE_NAME = 'ferreacosta-pos-v17';
const CORE_ASSETS = [
  './',
  './index.html',
  './manifest.json'
];

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(CACHE_NAME).then(function (cache) {
      return cache.addAll(CORE_ASSETS).catch(function () {
        return Promise.resolve();
      });
    })
  );
  self.skipWaiting();
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(
        keys.map(function (key) {
          if (key !== CACHE_NAME) {
            return caches.delete(key);
          }
          return Promise.resolve();
        })
      );
    })
  );
  self.clients.claim();
});

self.addEventListener('fetch', function (event) {
  const req = event.request;

  // Solo peticiones GET del mismo origen (evita errores de Kaspersky u otros dominios externos)
  if (req.method !== 'GET') {
    return;
  }

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) {
    return;
  }

  // No interceptar llamadas a Google Apps Script / APIs externas si las hubiera
  if (url.pathname.includes('/exec')) {
    return;
  }

  event.respondWith(
    fetch(req)
      .then(function (networkResponse) {
        if (
          networkResponse &&
          networkResponse.status === 200 &&
          networkResponse.type === 'basic'
        ) {
          const responseClone = networkResponse.clone();
          caches.open(CACHE_NAME).then(function (cache) {
            cache.put(req, responseClone);
          });
        }
        return networkResponse;
      })
      .catch(function () {
        return caches.match(req).then(function (cachedResponse) {
          if (cachedResponse) {
            return cachedResponse;
          }
          if (req.mode === 'navigate') {
            return caches.match('./index.html').then(function (indexCache) {
              return indexCache || new Response('Sin conexión y sin caché disponible.', {
                status: 503,
                statusText: 'Service Unavailable',
                headers: { 'Content-Type': 'text/plain; charset=utf-8' }
              });
            });
          }
          return new Response('', {
            status: 504,
            statusText: 'Gateway Timeout'
          });
        });
      })
  );
});
