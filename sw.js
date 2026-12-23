const CACHE_NAME = 'piyo-grill-v67';

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.map((key) => caches.delete(key)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;

  const isDocument =
    event.request.mode === 'navigate' ||
    url.pathname.endsWith('.html') ||
    url.pathname.endsWith('.xml') ||
    url.pathname.endsWith('.txt');
  const isImage = event.request.destination === 'image';

  event.respondWith(
    fetch(event.request, isDocument ? { cache: 'no-store' } : undefined)
      .then((response) => {
        const contentType = response.headers.get('content-type') || '';
        const validToCache =
          response &&
          response.status === 200 &&
          (!isImage || contentType.startsWith('image/'));
        if (validToCache) {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
        }
        return response;
      })
      .catch(() => caches.match(event.request))
  );
});
