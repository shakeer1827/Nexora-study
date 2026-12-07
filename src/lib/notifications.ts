export interface LocalNotificationOptions {
  body?: string;
  url?: string;
  tag?: string;
}

export interface LocalNotificationResult {
  ok: boolean;
  via: 'service-worker' | 'window' | 'unsupported';
  error?: string;
}

async function getReadyServiceWorker(timeoutMs = 3500): Promise<ServiceWorkerRegistration | null> {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) {
    return null;
  }

  try {
    let registration = await navigator.serviceWorker.getRegistration();
    if (!registration) {
      registration = await navigator.serviceWorker.register('/sw.js');
    }

    const readyRegistration = await Promise.race<ServiceWorkerRegistration | null>([
      navigator.serviceWorker.ready,
      new Promise<null>((resolve) => {
        window.setTimeout(() => resolve(null), timeoutMs);
      }),
    ]);

    return readyRegistration || registration || null;
  } catch {
    return null;
  }
}

export async function getExistingPushSubscription(): Promise<PushSubscription | null> {
  const reg = await getReadyServiceWorker(2500);
  if (!reg || !('pushManager' in reg)) return null;
  try {
    return await reg.pushManager.getSubscription();
  } catch {
    return null;
  }
}

/**
 * Displays a local browser/OS notification safely across Android Chrome, iOS PWA, and Desktop.
 * Always prefers ServiceWorkerRegistration.showNotification() because mobile browsers throw
 * "Illegal constructor" when calling new Notification(...) directly.
 */
export async function showLocalNotification(
  title: string,
  options: LocalNotificationOptions = {}
): Promise<LocalNotificationResult> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return { ok: false, via: 'unsupported', error: 'Browser notifications are not supported.' };
  }

  if (Notification.permission !== 'granted') {
    return { ok: false, via: 'unsupported', error: 'Notification permission is not granted.' };
  }

  const notificationOptions: NotificationOptions = {
    body: options.body || '',
    icon: '/icon-192.png',
    badge: '/icon-192.png',
    tag: options.tag || 'studyverse-reminder',
    data: { url: options.url || '/notifications' },
  };

  const reg = await getReadyServiceWorker();
  if (reg && typeof reg.showNotification === 'function') {
    try {
      await reg.showNotification(title, notificationOptions);
      return { ok: true, via: 'service-worker' };
    } catch {
      // Fall through only for browsers where Service Worker notification fails
    }
  }

  try {
    // Only safe on desktop browsers where the Notification constructor is permitted
    new Notification(title, notificationOptions);
    return { ok: true, via: 'window' };
  } catch (err) {
    return {
      ok: false,
      via: 'unsupported',
      error:
        err instanceof Error
          ? err.message
          : 'This browser requires Service Worker support to show device notifications.',
    };
  }
}

export function playNotificationChime(): void {
  if (typeof window === 'undefined') return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    if (ctx.state === 'suspended') {
      void ctx.resume();
    }

    const now = ctx.currentTime;
    const notes = [523.25, 659.25];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.12);
      gain.gain.setValueAtTime(0.001, now + idx * 0.12);
      gain.gain.exponentialRampToValueAtTime(0.14, now + idx * 0.12 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.12 + 0.22);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.12);
      osc.stop(now + idx * 0.12 + 0.24);
    });

    window.setTimeout(() => {
      void ctx.close().catch(() => {});
    }, 800);
  } catch {
    // Ignore autoplay/Web Audio restrictions cleanly
  }
}

export function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}
