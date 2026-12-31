import { PushAPI } from '../services/PushAPI';
import { getInstallPlatform } from './pwaInstall';

export function pushSupport() {
  if (typeof window === 'undefined') return { supported: false };
  const standalone = window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  const installFirst = getInstallPlatform() === 'ios' && !standalone;
  return {
    installFirst,
    supported: !installFirst && window.isSecureContext && 'serviceWorker' in navigator &&
      'PushManager' in window && 'Notification' in window,
  };
}

export function decodePublicKey(value) {
  const padded = (value + '='.repeat((4 - value.length % 4) % 4)).replace(/-/g, '+').replace(/_/g, '/');
  return Uint8Array.from(atob(padded), c => c.charCodeAt(0));
}
const encodeKey = (arrayBuffer) => btoa(String.fromCharCode(...new Uint8Array(arrayBuffer)))
  .replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

export function serializePushSubscription(subscription) {
  return {
    endpoint: subscription.endpoint,
    keys: {
      p256dh: encodeKey(subscription.getKey('p256dh')),
      auth: encodeKey(subscription.getKey('auth')),
    },
  };
}

export async function getPushRegistration() {
  if (!pushSupport().supported) return null;
  const existing = await navigator.serviceWorker.getRegistration('/');
  if (existing?.active) return existing;
  // Production PWA registration happens after load. Never wait forever.
  let timer;
  try {
    return await Promise.race([
      navigator.serviceWorker.ready,
      new Promise(resolve => { timer = setTimeout(() => resolve(null), 4000); }),
    ]);
  } finally { clearTimeout(timer); }
}

export async function disablePushSubscription(subscription, { removeServer = true } = {}) {
  if (!subscription) return true;
  const localOperation = Promise.resolve().then(() => subscription.unsubscribe());
  // Send removal before auth logout, without holding up local unsubscribe.
  const remoteOperation = removeServer
    ? Promise.resolve().then(() => PushAPI.unsubscribe(subscription.endpoint)) : Promise.resolve(null);
  let timer;
  // Treat only actual unsubscribe or a successful server removal as success.
  // Wait for both (before clearing auth), but cap latency on a poor network.
  return await new Promise(resolve => {
    let completed = 0;
    let succeeded = false;
    const finish = (ok) => {
      completed += 1;
      succeeded ||= Boolean(ok);
      if (completed === 2) { clearTimeout(timer); resolve(succeeded); }
    };
    timer = setTimeout(() => resolve(succeeded), 2500);
    localOperation.then(value => finish(value === true), () => finish(false));
    remoteOperation.then(value => finish(value?.success === true && value?.registered === false), () => finish(false));
  });
}

// Best effort on sign-out or an expired/changed account. Never allow an old
// device subscription to be silently inherited by a newly signed-in member.
export async function disablePushForCurrentDevice({ removeServer = true } = {}) {
  try {
    if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;
    let timer;
    // Guard native registration APIs too: sign-out should remain responsive.
    await Promise.race([
      (async () => {
        const registration = await navigator.serviceWorker.getRegistration('/');
        const subscription = await registration?.pushManager?.getSubscription();
        await disablePushSubscription(subscription, { removeServer });
      })(),
      new Promise(resolve => { timer = setTimeout(resolve, 2700); }),
    ]).finally(() => clearTimeout(timer));
  } catch { /* explicit auth action still proceeds */ }
}
