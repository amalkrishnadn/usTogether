// This service worker stores only a public, generic offline page.
// Never intercept or cache APIs, Socket.IO, private content, or non-navigation requests.
const CACHE_PREFIX = 'ustogether-public-offline-';
const CACHE = CACHE_PREFIX + 'v1';
const FALLBACK = '/offline.html';

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const response = await fetch(FALLBACK, { cache: 'reload', credentials: 'omit' });
    if (!response.ok || !response.headers.get('content-type')?.includes('text/html')) {
      throw new Error('Offline page unavailable');
    }
    const cache = await caches.open(CACHE);
    await cache.put(FALLBACK, response);
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) {
      if (key.startsWith(CACHE_PREFIX) && key !== CACHE) await caches.delete(key);
    }
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || request.mode !== 'navigate' ||
      url.origin !== self.location.origin ||
      /^\/(?:api|socket\.io)(?:\/|$)/.test(url.pathname)) return;

  // Always request current server content; never save navigation responses.
  event.respondWith(fetch(request).catch(async () => {
    const cache = await caches.open(CACHE);
    return (await cache.match(FALLBACK)) || new Response('You are offline. Reconnect to UsTogether.', {
      status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' },
    });
  }));
});
