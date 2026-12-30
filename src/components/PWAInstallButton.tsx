import { useState } from 'react';
import { Download, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'sidebar' | 'inline' | 'card';
}

export function PWAInstallButton({ variant = 'inline' }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, platform, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      await install();
      return;
    }
    setShowGuide(true);
  };

  const label = isInstallable ? 'Install App' : platform === 'ios' ? 'Add to Home' : 'Install on Android';

  return (
    <>
      {variant === 'card' ? (
        <section className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-start gap-3">
            <Smartphone className="h-5 w-5 text-teal-700 shrink-0 mt-0.5" />
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900">
                Install as an Android app
              </h2>
              <p className="mt-1 text-xs text-slate-600 max-w-xl leading-relaxed">
                Install TutorScout on Android 11+ directly from Chrome for a full-screen home-screen app icon, bottom navigation, and offline access to your saved matches and rules.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void handleClick()}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-teal-700 rounded-lg hover:bg-teal-800 transition-colors whitespace-nowrap shrink-0"
          >
            <Download className="h-3.5 w-3.5" />
            <span>{label}</span>
          </button>
        </section>
      ) : variant === 'sidebar' ? (
        <button
          type="button"
          onClick={() => void handleClick()}
          className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-teal-800 bg-teal-50 hover:bg-teal-100 rounded-lg transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
        >
          <Download className="h-3.5 w-3.5 shrink-0 text-teal-700" />
          <span>{label}</span>
        </button>
      ) : (
        <button
          type="button"
          onClick={() => void handleClick()}
          className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-teal-700 bg-teal-50 border border-teal-200 rounded-lg hover:bg-teal-100 transition-colors whitespace-nowrap shrink-0"
        >
          <Download className="h-3.5 w-3.5" />
          <span>{label}</span>
        </button>
      )}

      {showGuide && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <button
            type="button"
            aria-label="Close install guide"
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => setShowGuide(false)}
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="pwa-install-title"
            className="relative z-10 w-full max-w-sm bg-white border border-slate-200 rounded-2xl p-6 shadow-xl"
          >
            <div className="flex items-start justify-between gap-3">
              <h3 id="pwa-install-title" className="font-display text-base font-semibold text-slate-900">
                {platform === 'ios' ? 'Install on iPhone or iPad' : 'Install on Android 11'}
              </h3>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="Close dialog"
                className="p-1 -mr-1 -mt-1 text-slate-400 hover:text-slate-900 rounded-md"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {platform === 'ios' ? (
              <ol className="mt-3 space-y-2 text-sm text-slate-600 list-decimal list-inside leading-relaxed">
                <li>Open this page in <strong>Safari</strong>.</li>
                <li>Tap the <strong>Share</strong> icon in the toolbar.</li>
                <li>Choose <strong>Add to Home Screen</strong>, then tap <strong>Add</strong>.</li>
              </ol>
            ) : (
              <ol className="mt-3 space-y-2 text-sm text-slate-600 list-decimal list-inside leading-relaxed">
                <li>Open the shared TutorScout link directly in <strong>Chrome on Android 11</strong>.</li>
                <li>Tap the <strong>three-dot menu (⋮)</strong> in the top-right corner.</li>
                <li>Tap <strong>Install app</strong> (or <strong>Add to Home screen</strong>) and confirm.</li>
                <li>Launch <strong>TutorScout</strong> from your home screen in full-screen app mode.</li>
              </ol>
            )}

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="mt-5 w-full py-2.5 text-xs font-medium text-white bg-teal-700 rounded-lg hover:bg-teal-800 transition-colors"
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </>
  );
}
