import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import test from 'node:test';

function worker() {
  const handlers = new Map();
  let notification, opened, focused, windows = [];
  const self = {
    location: { origin: 'https://ustogether.test' },
    addEventListener: (name, handler) => handlers.set(name, handler),
    registration: { showNotification: async (...args) => { notification = args; } },
    clients: {
      matchAll: async () => windows,
      openWindow: async url => { opened = url; },
    },
  };
  vm.runInNewContext(readFileSync(new URL('../public/service-worker.js', import.meta.url), 'utf8'), { self, URL });
  return {
    notification: () => notification,
    opened: () => opened,
    focused: () => focused,
    setWindows: urls => { windows = urls.map(url => ({ url, focus: async () => { focused = url; } })); },
    async dispatch(type, data) {
      let promise;
      handlers.get(type)({ ...data, waitUntil: p => { promise = p; } });
      await promise;
    },
  };
}

test('worker displays only generic text and never uses an attacker-supplied link', async () => {
  const w = worker();
  await w.dispatch('push', { data: { json: () => ({
    title: 'Private name', body: 'Private goal', link: 'https://evil.test',
    notificationId: 'a'.repeat(24),
  }) } });
  const [title, options] = w.notification();
  assert.equal(title, 'UsTogether');
  assert.equal(options.body, 'You have a new update in UsTogether. Open the app to see it.');
  assert.equal(options.data.path, '/dashboard');
  assert.equal(options.tag, 'ustogether-' + 'a'.repeat(24));
  assert.equal(options.icon, '/icons/icon-192.png');
  await w.dispatch('notificationclick', { notification: { data: { path: 'https://evil.test' }, close() {} } });
  assert.equal(w.opened(), 'https://ustogether.test/dashboard');
});

test('worker focuses same-origin client without navigating or opening another window', async () => {
  const w = worker();
  w.setWindows(['https://evil.test/private', 'https://ustogether.test/tasks']);
  let closed = false;
  await w.dispatch('notificationclick', { notification: { close() { closed = true; } } });
  assert.equal(closed, true);
  assert.equal(w.focused(), 'https://ustogether.test/tasks');
  assert.equal(w.opened(), undefined);
});

test('worker groups allowed categories in one lock-screen message without revealing private text', async () => {
  const w = worker();
  await w.dispatch('push', { data: { json: () => ({
    notificationId: 'b'.repeat(24), counts: { task: 3, habit: 2, other: 'private', arbitrary: 99 }, body:'private title',
  }) } });
  const [, options] = w.notification();
  assert.equal(options.body, '3 task updates, 2 habit updates. Open UsTogether to see the details.');
  assert.equal(options.tag, 'ustogether-' + 'b'.repeat(24));
});
