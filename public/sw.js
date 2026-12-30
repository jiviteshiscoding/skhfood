const CACHE_NAME = 'farm-tracer-v4';
const SHELL = ['./', 'manifest.json', 'icon-192.svg', 'icon-512.svg'].map((path) => new URL(path, self.registration.scope).href);
// Lookups ignore Vary: a module script sends an Origin header that the cached copy was fetched without.
const FONT_HOSTS = ['fonts.googleapis.com', 'fonts.gstatic.com'];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(SHELL)));
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

async function store(request, response) {
  if (response.ok) {
    const cache = await caches.open(CACHE_NAME);
    await cache.put(request, response);
  }
}

self.addEventListener('message', (event) => {
  if (event.data?.type !== 'CACHE_URLS') return;
  event.waitUntil(
    caches.open(CACHE_NAME).then(async (cache) => {
      for (const url of event.data.urls) {
        if (!(await cache.match(url, { ignoreVary: true }))) await cache.add(url).catch(() => {});
      }
    })
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  const isFont = FONT_HOSTS.includes(url.hostname);
  // Database calls and map tiles go straight to the network.
  if (url.origin !== self.location.origin && !isFont) return;

  // File names under assets/ carry a content hash, so a cached copy is never stale.
  if (isFont || url.pathname.includes('/assets/')) {
    event.respondWith(
      caches.match(request, { ignoreVary: true }).then(
        (cached) =>
          cached ||
          fetch(request).then((response) => {
            event.waitUntil(store(request, response.clone()));
            return response;
          })
      )
    );
    return;
  }

  event.respondWith(
    fetch(request)
      .then((response) => {
        event.waitUntil(store(request, response.clone()));
        return response;
      })
      .catch(async () => {
        const cached = await caches.match(request, { ignoreVary: true });
        if (cached) return cached;
        if (request.mode === 'navigate') return caches.match(self.registration.scope, { ignoreVary: true });
        return new Response('Offline', { status: 503, statusText: 'Offline' });
      })
  );
});
