import { createECDH, ECDH } from 'node:crypto';
import { sendNotification } from 'web-push';
import PushSubscription from '../models/pushSubscriptionModel.js';

export const MAX_DEVICES = 10;
const PRIVATE_BODY = 'You have a new update in UsTogether. Open the app to see it.';
const MAX_QUEUED = 100;

// Push endpoints are capability URLs supplied by the browser. Never send requests to
// arbitrary URLs from the client, and only use direct HTTPS (web-push does not follow redirects).
export function validatePushEndpoint(value) {
  if (typeof value !== 'string' || value.length > 2048 || value.length < 25 ||
      /[\s\\\x00-\x1f\x7f]/.test(value)) return null;
  try {
    const url = new URL(value);
    const host = url.hostname;
    const allowedHost = host === 'fcm.googleapis.com' ||
      host === 'updates.push.services.mozilla.com' ||
      host === 'web.push.apple.com' ||
      /^[a-z0-9-]+\.push\.apple\.com$/.test(host);
    if (!allowedHost || url.protocol !== 'https:' || url.username || url.password ||
        url.port || url.hash || url.pathname === '/' || value !== url.href) return null;
    return value;
  } catch {
    return null;
  }
}

function decodeKey(value, size) {
  if (typeof value !== 'string' || !/^[A-Za-z0-9_-]+$/.test(value)) return null;
  const decoded = Buffer.from(value, 'base64url');
  return decoded.length === size && decoded.toString('base64url') === value ? decoded : null;
}

export function validatePushSubscription(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const endpoint = validatePushEndpoint(value.endpoint);
  const dh = decodeKey(value.keys?.p256dh, 65);
  const auth = decodeKey(value.keys?.auth, 16);
  if (!endpoint || !dh || dh[0] !== 4 || !auth) return null;
  // Reject invalid public curve points rather than deferring to encryption.
  try { ECDH.convertKey(dh, 'prime256v1', undefined, undefined, 'uncompressed'); }
  catch { return null; }
  return { endpoint, p256dh: value.keys.p256dh, auth: value.keys.auth };
}

export function getVapidConfig(env = process.env) {
  const publicKey = env.WEB_PUSH_VAPID_PUBLIC_KEY;
  const privateKey = env.WEB_PUSH_VAPID_PRIVATE_KEY;
  const subject = env.WEB_PUSH_VAPID_SUBJECT || 'https://ustogether-livid.vercel.app';
  const pub = decodeKey(publicKey, 65);
  const priv = decodeKey(privateKey, 32);
  if (!pub || !priv || pub[0] !== 4 || typeof subject !== 'string') return null;
  // Validate matching keypair before letting a browser create a subscription.
  try {
    const ecdh = createECDH('prime256v1');
    ecdh.setPrivateKey(priv);
    if (!ecdh.getPublicKey().equals(pub)) return null;
    const contact = new URL(subject);
    if ((!['mailto:', 'https:'].includes(contact.protocol)) ||
        (contact.protocol === 'https:' && !contact.hostname) ||
        (contact.protocol === 'mailto:' && !contact.pathname.includes('@'))) return null;
  } catch { return null; }
  return { publicKey, privateKey, subject };
}

export function genericPushPayload(notificationId) {
  const id = String(notificationId || '');
  return JSON.stringify({
    // Do not include partner names, task names, moods, due dates or text.
    title: 'UsTogether',
    body: PRIVATE_BODY,
    notificationId: /^[a-f0-9]{24}$/i.test(id) ? id : undefined,
  });
}

// Dependency injection permits delivery tests with no real network calls or accounts.
export async function deliverPushNotification({ workspaceId, recipient, notificationId }, {
  subscriptionStore = PushSubscription,
  send = sendNotification,
  config = getVapidConfig(),
} = {}) {
  if (!config || !workspaceId || !recipient) return;
  const records = await subscriptionStore.find({
    workspaceId, userId: recipient, vapidPublicKey: config.publicKey,
  }).limit(MAX_DEVICES).lean();
  const payload = genericPushPayload(notificationId);
  await Promise.allSettled(records.map(async (record) => {
    // Defense in depth: validate again, even for stored records.
    const subscription = validatePushSubscription({
      endpoint: record.endpoint,
      keys: { p256dh: record.p256dh, auth: record.auth },
    });
    if (!subscription) return;
    try {
      await send({
        endpoint: subscription.endpoint,
        keys: { p256dh: subscription.p256dh, auth: subscription.auth },
      }, payload, {
        vapidDetails: config,
        contentEncoding: 'aes128gcm',
        TTL: 3600,
        urgency: 'normal',
        timeout: 7000,
      });
    } catch (error) {
      // 404/410 are expired subscriptions; condition on current owner, endpoint
      // and key so a newer registration cannot be accidentally deleted.
      if (error?.statusCode === 404 || error?.statusCode === 410) {
        await subscriptionStore.deleteOne({
          _id: record._id, workspaceId, userId: recipient,
          endpoint: record.endpoint, vapidPublicKey: config.publicKey,
          p256dh: record.p256dh, auth: record.auth,
        });
      }
      // A transient provider failure must not impact notification creation.
      // Never log the endpoint, encryption keys or provider body.
    }
  }));
}

// Delivery is best effort and never delays a task/CRUD response. In-app notification
// remains durable if the process exits, provider is unavailable, or queue is full.
const jobs = [];
let running = 0;
const parallel = 2;
function drain() {
  while (jobs.length && running < parallel) {
    running += 1;
    const job = jobs.shift();
    deliverPushNotification(job)
      .catch(() => { /* In-app notification already saved. */ })
      .finally(() => { running -= 1; drain(); });
  }
}
export function enqueuePushNotification(job) {
  if (!getVapidConfig() || jobs.length >= MAX_QUEUED) return;
  jobs.push(job);
  drain();
}
