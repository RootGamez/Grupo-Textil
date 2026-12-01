/*
 * Service worker del panel F&A (hace la app instalable).
 * Política conservadora: la API es de otro origen y no pasa por aquí; las
 * navegaciones (HTML) siempre van a la red para no servir un panel viejo.
 * Solo se cachea lo inmutable: /assets/ (nombres con hash) e /icons/.
 * Al cambiar la lógica, subir CACHE_VERSION.
 */
const CACHE_VERSION = 'v1';
const STATIC_CACHE = `fa-cms-static-${CACHE_VERSION}`;

self.addEventListener('install', () => self.skipWaiting());

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys.filter((k) => k.startsWith('fa-cms-') && k !== STATIC_CACHE).map((k) => caches.delete(k)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

function isImmutable(pathname) {
  return pathname.startsWith('/assets/') || pathname.startsWith('/icons/');
}

async function cacheFirst(request) {
  const cache = await caches.open(STATIC_CACHE);
  const cached = await cache.match(request);
  if (cached) return cached;
  const response = await fetch(request);
  if (response.status === 200) await cache.put(request, response.clone());
  return response;
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (isImmutable(url.pathname)) {
    event.respondWith(cacheFirst(request));
    return;
  }
  // Resto (incl. navegaciones): red directa, sin caché.
  event.respondWith(fetch(request));
});
