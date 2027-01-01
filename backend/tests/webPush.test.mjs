import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createECDH, randomBytes } from 'node:crypto';
import { generateVAPIDKeys, generateRequestDetails } from 'web-push';
import { deliverPushNotification, genericPushPayload, getVapidConfig, validatePushEndpoint, validatePushSubscription } from '../utils/webPush.js';

const keys = () => {
  const curve = createECDH('prime256v1');
  curve.generateKeys();
  return { p256dh: curve.getPublicKey().toString('base64url'), auth: randomBytes(16).toString('base64url') };
};
const endpoint = 'https://fcm.googleapis.com/fcm/send/synthetic';
const subscription = { endpoint, keys: keys() };
const vapid = generateVAPIDKeys();
const env = {
  WEB_PUSH_VAPID_PUBLIC_KEY: vapid.publicKey,
  WEB_PUSH_VAPID_PRIVATE_KEY: vapid.privateKey,
  WEB_PUSH_VAPID_SUBJECT: 'mailto:test@example.invalid',
};

test('approved HTTPS browser push providers pass; SSRF endpoints and malformed URLs fail', () => {
  for (const url of [endpoint, 'https://updates.push.services.mozilla.com/wpush/v2/test', 'https://web.push.apple.com/test']) {
    assert.equal(validatePushEndpoint(url), url);
  }
  for (const url of ['https://localhost/secret', 'https://127.0.0.1/secret', 'https://[::1]/secret',
    'http://fcm.googleapis.com/fcm/send/test', 'https://fcm.googleapis.com.evil.test/test',
    'https://fcm.googleapis.com@evil.test/test', 'https://user@fcm.googleapis.com/test',
    'https://fcm.googleapis.com:9999/test', 'https://fcm.googleapis.com/test#secret',
    'https://evil.test/fcm.googleapis.com/test', 'https://fcm.googleapis.com/../', 'https://fcm.googleapis.com',
    'https://fcm.googleapis.com\\@evil.test/path', 'https://fcm.googleapis.com/test\n']) {
    assert.equal(validatePushEndpoint(url), null, url);
  }
});

test('subscription keys must be canonical base64url with a valid P-256 point', () => {
  assert.deepEqual(validatePushSubscription(subscription), { endpoint, ...subscription.keys });
  assert.equal(validatePushSubscription({ endpoint, keys: { auth: subscription.keys.auth, p256dh: 'bad' } }), null);
  assert.equal(validatePushSubscription({ endpoint, keys: { auth: 'bad', p256dh: subscription.keys.p256dh } }), null);
  const invalid = Buffer.alloc(65); invalid[0] = 4;
  assert.equal(validatePushSubscription({ endpoint, keys: { ...subscription.keys, p256dh: invalid.toString('base64url') } }), null);
  assert.equal(validatePushSubscription({ endpoint: { $ne: '' }, keys: subscription.keys }), null);
});

test('disabled and mismatched VAPID configs fail closed; actual library can encrypt without sending', () => {
  assert.equal(getVapidConfig({}), null);
  assert.equal(getVapidConfig({ ...env, WEB_PUSH_VAPID_PRIVATE_KEY: generateVAPIDKeys().privateKey }), null);
  assert.equal(getVapidConfig({ ...env, WEB_PUSH_VAPID_SUBJECT: 'http://localhost' }), null);
  const config = getVapidConfig(env);
  const request = generateRequestDetails(subscription, genericPushPayload('a'.repeat(24)), {
    vapidDetails: config, contentEncoding: 'aes128gcm', TTL: 3600, urgency: 'normal', timeout: 7000,
  });
  assert.equal(request.endpoint, endpoint);
  assert.equal(request.headers['Content-Encoding'], 'aes128gcm');
  assert(Buffer.isBuffer(request.body));
  assert(!request.body.includes('UsTogether'));
});

test('mock delivery filters workspace, user and matching VAPID key; sends generic content; removes expired device only', async () => {
  const config = getVapidConfig(env);
  const workspaceId = 'workspace-A', recipient = 'partner-B', notificationId = 'a'.repeat(24);
  const records = [
    { _id: 'ok', endpoint, ...subscription.keys },
    { _id: 'expired', endpoint: endpoint + '-expired', ...keys() },
    { _id: 'bad', endpoint: 'https://evil.test/target', ...keys() },
    { _id: 'transient', endpoint: endpoint + '-temp', ...keys() },
  ];
  const removed = [], sends = [];
  const store = {
    find(filter) {
      assert.deepEqual(filter, { workspaceId, userId: recipient, vapidPublicKey: config.publicKey });
      return { limit(n) { assert.equal(n, 10); return { lean: async () => records }; } };
    },
    deleteOne: async filter => removed.push(filter),
  };
  await deliverPushNotification({ workspaceId, recipient, notificationId }, {
    subscriptionStore: store, config, sleep: async () => {},
    send: async (target, payload, options) => {
      sends.push(target.endpoint);
      assert.deepEqual(JSON.parse(payload), {
        title: 'UsTogether', body: 'You have a new update in UsTogether. Open the app to see it.', notificationId,
      });
      assert.equal(options.vapidDetails.publicKey, config.publicKey);
      if (target.endpoint.endsWith('-expired')) throw { statusCode: 410 };
      if (target.endpoint.endsWith('-temp')) throw { statusCode: 503 };
    },
  });
  assert.deepEqual(sends.sort(), [endpoint, endpoint + '-expired', endpoint + '-temp', endpoint + '-temp'].sort());
  assert.equal(removed.length, 1);
  assert.equal(removed[0]._id, 'expired');
  assert.equal(removed[0].workspaceId, workspaceId);
  assert.equal(removed[0].userId, recipient);
  assert.equal(removed[0].endpoint, endpoint + '-expired');
  await deliverPushNotification({ workspaceId, recipient, notificationId }, {
    subscriptionStore: { find: () => assert.fail('disabled should not query subscriptions') }, config: null,
  });
});
