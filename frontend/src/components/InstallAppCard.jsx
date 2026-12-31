import { useSyncExternalStore } from 'react';
import { Smartphone, Download } from 'lucide-react';
import { getInstallPlatform, getInstallState, promptInstall, subscribeInstall } from '../utils/pwaInstall';

export default function InstallAppCard({ compact = false }) {
  const { prompt, installed } = useSyncExternalStore(subscribeInstall, getInstallState);
  if (installed) return null;
  const platform = getInstallPlatform();
  return (
    <section className={`card-base ${compact ? 'p-4 lg:hidden' : 'p-6 sm:p-8'}`} aria-label="Install UsTogether app">
      <div className="flex items-start gap-3">
        <div className="shrink-0 rounded-xl bg-linen border border-sand p-2.5 text-taupe-dark">
          <Smartphone className="h-5 w-5" aria-hidden="true" />
        </div>
        <div className="min-w-0 flex-1">
          <h2 className={`font-serif text-ink ${compact ? 'text-lg' : 'text-2xl'}`}>UsTogether, on your phone</h2>
          <p className="mt-1 text-sm text-muted">Install it on your home screen. No app store needed.</p>
          {prompt && (
            <button type="button" className="btn-primary mt-3" onClick={promptInstall}>
              <Download className="h-4 w-4" aria-hidden="true" /> Install app
            </button>
          )}
          {platform === 'ios' ? (
            <p className="mt-3 text-xs leading-relaxed text-muted">In Safari, tap Share → Add to Home Screen → Add. Turn on Open as Web App if shown.</p>
          ) : platform === 'android' ? (
            <p className="mt-3 text-xs leading-relaxed text-muted">In Chrome, open ⋮ → Install app (or Add to Home screen / Install and create shortcut).</p>
          ) : (
            <div className="mt-3 space-y-1 text-xs leading-relaxed text-muted">
              <p>iPhone: Safari → Share → Add to Home Screen.</p>
              <p>Android: Chrome → ⋮ → Install app or Add to Home screen.</p>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
