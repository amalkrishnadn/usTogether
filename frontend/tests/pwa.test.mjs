import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { getInstallPlatform } from '../src/utils/pwaInstall.js';

const manifest = JSON.parse(readFileSync(new URL('../public/manifest.webmanifest', import.meta.url)));
const worker = readFileSync(new URL('../public/service-worker.js', import.meta.url), 'utf8');
test('manifest declares standalone home-screen launch and valid icon dimensions', () => {
  assert.equal(manifest.id, '/');
  assert.equal(manifest.scope, '/');
  assert.equal(manifest.start_url, '/');
  assert.equal(manifest.display, 'standalone');
  for (const icon of manifest.icons) {
    const png = readFileSync(new URL('../public' + icon.src, import.meta.url));
    assert.equal(png.subarray(1, 4).toString(), 'PNG');
    assert.equal(png.readUInt32BE(16) + 'x' + png.readUInt32BE(20), icon.sizes);
  }
  assert(manifest.icons.some(i => i.purpose === 'maskable' && i.sizes === '512x512'));
});

test('iPhone, iPad, Android and desktop install instructions select correctly', () => {
  assert.equal(getInstallPlatform({ userAgent: 'iPhone' }), 'ios');
  assert.equal(getInstallPlatform({ userAgent: 'Macintosh', maxTouchPoints: 5 }), 'ios');
  assert.equal(getInstallPlatform({ userAgent: 'Android' }), 'android');
  assert.equal(getInstallPlatform({ userAgent: 'Macintosh', maxTouchPoints: 0 }), 'other');
});

test('service worker bypasses API, sockets, files, cross-origin and mutations', async () => {
  const listeners = {};
  const fetches = [];
  const fallback = new Response('public offline page');
  const fakeSelf = { location: { origin: 'https://app.example' }, addEventListener: (name, cb) => { listeners[name] = cb; } };
  runInNewContext(worker, {
    self: fakeSelf, URL, Response,
    fetch: async request => { fetches.push(request); throw new Error('offline'); },
    caches: { open: async () => ({ match: async path => { assert.equal(path, '/offline.html'); return fallback; } }) },
  });
  const req = (path, mode = 'navigate', method = 'GET') => ({ url: new URL(path, fakeSelf.location.origin).href, method, mode });
  for (const request of [req('/api/private'), req('/api'), req('/socket.io/'), req('/assets/main.js', 'cors'), req('https://other.example/'), req('/tasks','navigate','POST')]) {
    listeners.fetch({ request, respondWith: () => assert.fail('Private or non-navigation request intercepted') });
  }
  assert.equal(fetches.length, 0);
  let promise;
  listeners.fetch({ request: req('/tasks'), respondWith: p => { promise = p; } });
  assert.equal(await promise, fallback);
  assert.equal(fetches.length, 1);
});
