import { useEffect, useState } from 'react';
import { Bell, BellOff, Loader2 } from 'lucide-react';
import { useLocation } from 'react-router-dom';
import toast from 'react-hot-toast';
import { PushAPI } from '../services/PushAPI';
import { decodePublicKey, disablePushSubscription, getPushRegistration, pushSupport, serializePushSubscription } from '../utils/webPush';

export default function PushSettings() {
  const location = useLocation();
  const [support] = useState(pushSupport);
  const [state, setState] = useState({ loading: support.supported, configured: false, registered: false });
  const [busy, setBusy] = useState(false);
  const [refresh, setRefresh] = useState(0);

  useEffect(() => {
    if (location.hash === '#push-notifications') {
      const frame = requestAnimationFrame(() => document.getElementById('push-notifications')?.scrollIntoView({ block: 'start' }));
      return () => cancelAnimationFrame(frame);
    }
  }, [location.hash]);

  useEffect(() => {
    if (!support.supported) return;
    let active = true;
    (async () => {
      try {
        const [config, registration] = await Promise.all([PushAPI.config(), getPushRegistration()]);
        const subscription = await registration?.pushManager?.getSubscription();
        const status = config.configured && subscription
          ? await PushAPI.status(subscription.endpoint) : { registered: false };
        if (active) setState({ ...config, ...status, registration, subscription, loading: false, error: false });
      } catch {
        if (active) setState({ loading: false, configured: false, registered: false, error: true });
      }
    })();
    return () => { active = false; };
  }, [support.supported, refresh]);

  const enable = async () => {
    if (busy || !state.configured || !state.registration || !state.publicKey) return;
    setBusy(true);
    let newSubscription;
    try {
      // The permission request is directly initiated by this button gesture.
      const permission = Notification.permission === 'granted'
        ? 'granted' : await Notification.requestPermission();
      if (permission !== 'granted') {
        toast.error('Notifications were not allowed. You can change permission in browser settings.');
        return;
      }
      // If an older local subscription is not registered for this user/config,
      // unsubscribe it before creating another (account switch/key rotation).
      const old = await state.registration.pushManager.getSubscription();
      if (old && !state.registered) {
        await old.unsubscribe();
        if (await state.registration.pushManager.getSubscription()) throw new Error('Old subscription could not be cleared');
      }
      newSubscription = await state.registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: decodePublicKey(state.publicKey),
      });
      await PushAPI.subscribe(serializePushSubscription(newSubscription));
      setState(prev => ({ ...prev, registered: true, subscription: newSubscription }));
      toast.success('Phone notifications enabled for this device.');
    } catch {
      // Do not leave an unregistered subscription on this device.
      if (newSubscription) await disablePushSubscription(newSubscription);
      toast.error('Unable to enable phone notifications. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const disable = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const subscription = state.subscription || await state.registration?.pushManager?.getSubscription();
      if (!(await disablePushSubscription(subscription))) throw new Error('Unable to disable');
      setState(prev => ({ ...prev, registered: false, subscription: null }));
      toast.success('Phone notifications disabled for this device.');
    } catch {
      toast.error('Unable to remove notifications. Please try again, or turn them off in browser settings.');
    } finally {
      setBusy(false);
    }
  };

  const permission = support.supported ? Notification.permission : 'default';
  return (
    <section id="push-notifications" className="card-base p-6 sm:p-8 scroll-mt-24" aria-label="Phone notifications">
      <div className="flex items-start gap-4">
        <div className="rounded-xl bg-linen border border-sand p-2.5 text-taupe-dark shrink-0">
          {state.registered ? <Bell className="h-5 w-5" /> : <BellOff className="h-5 w-5" />}
        </div>
        <div className="min-w-0 flex-1">
          <h2 className="font-serif text-2xl text-ink">Phone notifications</h2>
          <p className="mt-1 text-sm text-muted">Receive a generic alert when your partner updates your shared space or a reminder is generated. Private details are never shown on the lock screen.</p>
          {support.installFirst ? (
            <p className="mt-3 text-sm text-muted">On iPhone or iPad, install UsTogether on your Home Screen, open it from the icon and return to Settings. Web Push requires iOS/iPadOS 16.4 or later.</p>
          ) : !support.supported ? (
            <p className="mt-3 text-sm text-muted">This browser does not support Web Push. Your in-app notifications are still available.</p>
          ) : state.loading ? (
            <p className="mt-3 text-sm text-muted" role="status">Checking notification availability…</p>
          ) : state.error ? (
            <div className="mt-3"><p className="text-sm text-muted">Unable to check notifications.</p><button type="button" className="btn-secondary mt-2" onClick={() => { setState(prev => ({ ...prev, loading: true })); setRefresh(x => x + 1); }}>Retry</button></div>
          ) : (
            <div className="mt-4 space-y-3">
              {!state.configured && <p className="text-sm text-muted">Phone notifications are not configured on the server. In-app notifications still work.</p>}
              {state.configured && !state.registration && <p className="text-sm text-muted">The app is still preparing. Reload this page and try again.</p>}
              {permission === 'denied' && <p className="text-sm text-muted">Notifications are blocked. Allow them in your browser or device settings to enable alerts.</p>}
              {state.registered && permission === 'granted' && <p className="text-sm font-medium text-ink">Enabled on this device</p>}
              {state.registered || (!state.configured && state.subscription) || (permission === 'denied' && state.subscription) ? (
                <button type="button" className="btn-secondary" disabled={busy} onClick={disable}>
                  {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <BellOff className="h-4 w-4" />}
                  Disable on this device
                </button>
              ) : (
                <button type="button" className="btn-primary" disabled={busy || !state.configured || !state.registration || permission === 'denied'} onClick={enable}>
                  {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Bell className="h-4 w-4" />}
                  Enable on this device
                </button>
              )}
            </div>
          )}
          <p className="mt-4 text-xs leading-relaxed text-muted">Alerts are optional and device-specific. Signing out disables them for this browser. Reminders are sent when the server creates them; they may be delayed when the free server is asleep.</p>
        </div>
      </div>
    </section>
  );
}
