const hasWindow = typeof window !== 'undefined';
const media = hasWindow ? window.matchMedia('(display-mode: standalone)') : null;
const isStandalone = () => Boolean(media?.matches || (hasWindow && window.navigator.standalone));
let snapshot = { prompt: null, installed: isStandalone() };
const subscribers = new Set();
function publish(next) {
  snapshot = next;
  subscribers.forEach((listener) => listener());
}
export function subscribeInstall(listener) {
  subscribers.add(listener);
  return () => subscribers.delete(listener);
}
export function getInstallState() { return snapshot; }
if (hasWindow) {
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    if (!snapshot.installed) publish({ prompt: event, installed: false });
  });
  window.addEventListener('appinstalled', () => publish({ prompt: null, installed: true }));
  media?.addEventListener?.('change', () => publish({ prompt: null, installed: isStandalone() }));
}
export async function promptInstall() {
  const event = snapshot.prompt;
  if (!event) return;
  try {
    await event.prompt();
    const choice = await event.userChoice;
    if (choice?.outcome === 'accepted') publish({ prompt: null, installed: true });
  } catch {
    // Browser may no longer permit the saved prompt. Manual instructions remain.
  } finally {
    if (snapshot.prompt === event) publish({ ...snapshot, prompt: null });
  }
}
export function getInstallPlatform(navigatorLike = hasWindow ? window.navigator : {}) {
  const ua = navigatorLike.userAgent || '';
  if (/iPad|iPhone|iPod/i.test(ua) || (/Mac/i.test(ua) && navigatorLike.maxTouchPoints > 1)) return 'ios';
  if (/Android/i.test(ua)) return 'android';
  return 'other';
}
export function registerPwa() {
  if (!hasWindow || !import.meta.env.PROD || !('serviceWorker' in navigator)) return;
  const register = () => navigator.serviceWorker.register('/service-worker.js', { scope: '/' }).catch(() => {
    // Installing is optional; ordinary web usage must never be blocked.
  });
  if (document.readyState === 'complete') register();
  else window.addEventListener('load', register, { once: true });
}
