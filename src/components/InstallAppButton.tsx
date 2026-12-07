import { useState } from 'react';
import { createPortal } from 'react-dom';
import { CheckCircle2, Download, MoreVertical, Share, Smartphone, X } from 'lucide-react';
import { usePwaInstall } from '../lib/pwaInstall';

interface InstallAppButtonProps {
  label?: string;
  variant?: 'primary' | 'outline' | 'compact' | 'sidebar';
  className?: string;
  hideWhenInstalled?: boolean;
}

export function InstallAppButton({
  label = 'Get App',
  variant = 'outline',
  className = '',
  hideWhenInstalled = true,
}: InstallAppButtonProps) {
  const { isInstalled, platform, promptInstall } = usePwaInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled && hideWhenInstalled) {
    return null;
  }

  if (isInstalled && !hideWhenInstalled) {
    return (
      <div
        className={`inline-flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300 ${className}`}
      >
        <CheckCircle2 className="h-4 w-4 shrink-0" />
        <span>NEXORA STUDY App Installed</span>
      </div>
    );
  }

  const handleClick = async () => {
    const result = await promptInstall();
    if (result === 'manual') {
      setShowGuide(true);
    }
  };

  const baseStyles =
    variant === 'primary'
      ? 'inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-3 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700 transition-colors'
      : variant === 'sidebar'
        ? 'flex w-full items-center justify-center gap-2 rounded-xl border border-indigo-200 bg-indigo-50 px-3.5 py-2.5 text-sm font-semibold text-indigo-700 hover:bg-indigo-100 dark:border-indigo-800/70 dark:bg-indigo-950/50 dark:text-indigo-300 dark:hover:bg-indigo-950 transition-colors'
        : variant === 'compact'
          ? 'inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 dark:border-indigo-800 dark:bg-indigo-950/50 dark:text-indigo-300 transition-colors'
          : 'inline-flex items-center justify-center gap-2 rounded-xl border border-indigo-200 bg-indigo-50/70 px-4 py-2 text-sm font-semibold text-indigo-700 hover:bg-indigo-100 dark:border-indigo-800 dark:bg-indigo-950/40 dark:text-indigo-300 transition-colors';

  return (
    <>
      <button type="button" onClick={handleClick} className={`${baseStyles} ${className}`}>
        <Download className="h-4 w-4 shrink-0" />
        <span>{label}</span>
      </button>

      {showGuide &&
        typeof document !== 'undefined' &&
        createPortal(
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-sm">
                  <Smartphone className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                    Install NEXORA STUDY App
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Add to your home screen for a full-screen app experience
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800"
                aria-label="Close install instructions"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-5 space-y-3 text-sm text-slate-700 dark:text-slate-300">
              {platform === 'ios' ? (
                <ol className="space-y-2.5 rounded-xl bg-slate-50 p-4 dark:bg-slate-800/60">
                  <li className="flex items-start gap-2.5">
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-indigo-600 text-xs font-bold text-white">
                      1
                    </span>
                    <span>
                      Tap the <Share className="inline h-4 w-4 text-indigo-600" /> <strong>Share</strong> button at
                      the bottom or top of Safari.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-indigo-600 text-xs font-bold text-white">
                      2
                    </span>
                    <span>
                      Scroll down and tap <strong>Add to Home Screen</strong>, then tap <strong>Add</strong>.
                    </span>
                  </li>
                </ol>
              ) : platform === 'android' ? (
                <ol className="space-y-2.5 rounded-xl bg-slate-50 p-4 dark:bg-slate-800/60">
                  <li className="flex items-start gap-2.5">
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-indigo-600 text-xs font-bold text-white">
                      1
                    </span>
                    <span>
                      Open this site in <strong>Chrome</strong> and tap the{' '}
                      <MoreVertical className="inline h-4 w-4 text-indigo-600" /> <strong>menu</strong> (top-right).
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-indigo-600 text-xs font-bold text-white">
                      2
                    </span>
                    <span>
                      Tap <strong>Install app</strong> or <strong>Add to Home screen</strong> → <strong>Install</strong>.
                    </span>
                  </li>
                </ol>
              ) : (
                <ol className="space-y-2.5 rounded-xl bg-slate-50 p-4 dark:bg-slate-800/60">
                  <li className="flex items-start gap-2.5">
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-indigo-600 text-xs font-bold text-white">
                      1
                    </span>
                    <span>
                      In Chrome or Edge, click the <strong>Install icon</strong> in the right side of the address bar,
                      or open the browser <strong>⋮ menu</strong>.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-indigo-600 text-xs font-bold text-white">
                      2
                    </span>
                    <span>
                      Select <strong>Install NEXORA STUDY</strong> to pin it to your desktop / app launcher.
                    </span>
                  </li>
                </ol>
              )}
            </div>

            <div className="mt-5 flex justify-end">
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
              >
                Got it
              </button>
            </div>
          </div>
        </div>,
          document.body
        )}
    </>
  );
}
