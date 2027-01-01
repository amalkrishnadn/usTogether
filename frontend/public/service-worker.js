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

// Opt-in phone alerts deliberately contain no private workspace information.
self.addEventListener('push', (event) => {
  let id, counts;
  try { const data = event.data?.json(); id = data?.notificationId; counts = data?.counts; } catch { /* generic alert */ }
  const labels = { task: 'task', event: 'calendar', goal: 'goal', habit: 'habit', note: 'note', bucket: 'bucket list', wishlist: 'wishlist', workspace: 'workspace', checkin: 'check-in', memory: 'memory', finance: 'budget', shopping: 'shopping', other: 'other' };
  const groups = Object.entries(labels).flatMap(([type, label]) => {
    const count = counts?.[type];
    return Number.isSafeInteger(count) && count > 0 && count <= 100000 ? [`${count} ${label} update${count === 1 ? '' : 's'}`] : [];
  });
  const body = groups.length ? `${groups.join(', ')}. Open UsTogether to see the details.`
    : 'You have a new update in UsTogether. Open the app to see it.';
  const tag = typeof id === 'string' && /^[a-f0-9]{24}$/i.test(id)
    ? `ustogether-${id}` : 'ustogether-update';
  event.waitUntil(self.registration.showNotification('UsTogether', {
    body,
    icon: '/icons/icon-192.png',
    tag,
    // Never use arbitrary payload URLs or notification text from the server.
    data: { path: '/dashboard' },
  }));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const target = new URL('/dashboard', self.location.origin).href;
  event.waitUntil((async () => {
    const clients = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const client of clients) {
      if (new URL(client.url).origin === self.location.origin && 'focus' in client) {
        // Don't discard unsaved form state in a running app; just foreground it.
        return client.focus();
      }
    }
    return self.clients.openWindow(target);
  })());
});
