import { useEffect, useState } from 'react';

export interface BeforeInstallPromptEvent extends Event {
  readonly platforms: string[];
  readonly userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
  prompt: () => Promise<void>;
}

let deferredPrompt: BeforeInstallPromptEvent | null = null;
let installedFlag = false;
const listeners = new Set<() => void>();

function notifyListeners() {
  for (const listener of listeners) {
    listener();
  }
}

export function isRunningStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  const nav = window.navigator as Navigator & { standalone?: boolean };
  return (
    window.matchMedia?.('(display-mode: standalone)').matches === true ||
    window.matchMedia?.('(display-mode: window-controls-overlay)').matches === true ||
    nav.standalone === true
  );
}

export function detectDevicePlatform(): 'ios' | 'android' | 'desktop' {
  if (typeof navigator === 'undefined') return 'desktop';
  const ua = navigator.userAgent || '';
  const isIos =
    /iphone|ipad|ipod/i.test(ua) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  if (isIos) return 'ios';
  if (/android/i.test(ua)) return 'android';
  return 'desktop';
}

export function initPwaInstallListener(): void {
  if (typeof window === 'undefined') return;
  const win = window as Window & { __studyversePwaInit?: boolean };
  if (win.__studyversePwaInit) return;
  win.__studyversePwaInit = true;

  installedFlag = isRunningStandalone();

  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    deferredPrompt = event as BeforeInstallPromptEvent;
    notifyListeners();
  });

  window.addEventListener('appinstalled', () => {
    deferredPrompt = null;
    installedFlag = true;
    notifyListeners();
  });
}

// Initialize immediately on module import so early browser events are captured
initPwaInstallListener();

export async function promptNativeInstall(): Promise<'accepted' | 'dismissed' | 'manual'> {
  if (!deferredPrompt) {
    return 'manual';
  }
  const promptEvent = deferredPrompt;
  await promptEvent.prompt();
  const choice = await promptEvent.userChoice;
  if (choice.outcome === 'accepted') {
    deferredPrompt = null;
    installedFlag = true;
  } else {
    deferredPrompt = null;
  }
  notifyListeners();
  return choice.outcome;
}

export function usePwaInstall() {
  const [, setTick] = useState(0);

  useEffect(() => {
    initPwaInstallListener();
    const update = () => setTick((t) => t + 1);
    listeners.add(update);

    const media = window.matchMedia?.('(display-mode: standalone)');
    if (media?.addEventListener) {
      media.addEventListener('change', update);
    }

    return () => {
      listeners.delete(update);
      if (media?.removeEventListener) {
        media.removeEventListener('change', update);
      }
    };
  }, []);

  return {
    canPromptNatively: deferredPrompt !== null,
    isInstalled: installedFlag || isRunningStandalone(),
    platform: detectDevicePlatform(),
    promptInstall: promptNativeInstall,
  };
}
