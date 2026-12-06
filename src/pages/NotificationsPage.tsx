import { useEffect, useState } from 'react';
import { Bell, BellRing, Check, Info, Loader2 } from 'lucide-react';
import { AppShell } from '../components/AppShell';
import { useAuth } from '../contexts/AuthContext';
import { apiRequest } from '../lib/api';
import { supabase } from '../lib/supabase';
import type { NotificationItem, NotificationPreferences } from '../types/studyverse';

function urlBase64ToUint8Array(base64String: string) {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export function NotificationsPage() {
  const { user } = useAuth();
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [prefs, setPrefs] = useState<NotificationPreferences | null>(null);
  const [permission, setPermission] = useState<NotificationPermission>(
    typeof Notification !== 'undefined' ? Notification.permission : 'denied'
  );
  const [pushSupported] = useState(
    typeof window !== 'undefined' &&
      'Notification' in window &&
      'serviceWorker' in navigator &&
      'PushManager' in window
  );
  const [vapidPublicKey, setVapidPublicKey] = useState<string | null>(
    (import.meta.env.VITE_VAPID_PUBLIC_KEY || '').trim() || null
  );
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const loadData = async () => {
    if (!supabase || !user) return;
    const [nRes, pRes] = await Promise.all([
      supabase
        .from('notifications')
        .select('*')
        .eq('user_id', user.id)
        .order('scheduled_for', { ascending: false })
        .limit(30),
      supabase.from('notification_preferences').select('*').eq('user_id', user.id).maybeSingle(),
    ]);
    setNotifications((nRes.data || []) as NotificationItem[]);
    if (pRes.data) {
      setPrefs(pRes.data as NotificationPreferences);
    } else {
      setPrefs({
        user_id: user.id,
        enabled: true,
        lead_minutes: 10,
        sound_enabled: true,
        reminder_frequency: 'every_session',
        daily_summary_time: '21:00',
        missed_session_alerts: true,
        quiz_reminders: true,
      });
    }
  };

  useEffect(() => {
    void loadData();
    void apiRequest<{ integrations?: { vapidPublicKey?: string | null } }>('/api/health', {
      requireAuth: false,
    })
      .then((h) => {
        if (h.integrations?.vapidPublicKey) setVapidPublicKey(h.integrations.vapidPublicKey);
      })
      .catch(() => {});
  }, [user]);

  const requestDevicePush = async () => {
    setStatusMsg(null);
    if (!pushSupported) {
      setStatusMsg(
        'This browser/device does not support background Web Push notifications. In-app reminders will still appear here.'
      );
      return;
    }

    const perm = await Notification.requestPermission();
    setPermission(perm);

    if (perm !== 'granted') {
      setStatusMsg('Notification permission was not granted. You can enable it later in browser settings.');
      return;
    }

    try {
      const reg = await navigator.serviceWorker.ready;
      if (!vapidPublicKey) {
        new Notification('STUDYVERSE Notifications Ready', {
          body: 'Browser alerts are enabled! Add VAPID_PUBLIC_KEY & VAPID_PRIVATE_KEY in .env.local for background Web Push.',
          icon: '/favicon.svg',
        });
        setStatusMsg(
          'Browser permission granted! Configure VAPID keys in .env.local to also enable background Web Push when the tab is closed.'
        );
        return;
      }

      const sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(vapidPublicKey),
      });

      const subJson = sub.toJSON();
      if (supabase && user && subJson.endpoint && subJson.keys?.p256dh && subJson.keys?.auth) {
        await supabase.from('push_subscriptions').upsert(
          {
            user_id: user.id,
            endpoint: subJson.endpoint,
            p256dh: subJson.keys.p256dh,
            auth: subJson.keys.auth,
            user_agent: navigator.userAgent,
          },
          { onConflict: 'user_id,endpoint' }
        );
      }

      await apiRequest('/api/push/test', {
        method: 'POST',
        body: {
          subscription: subJson,
          title: 'STUDYVERSE Push Connected',
          message: 'Your study session reminders will arrive even when STUDYVERSE is closed.',
        },
      });
      setStatusMsg('Background Web Push enabled and test notification sent!');
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Could not complete Web Push subscription.');
    }
  };

  const savePreferences = async () => {
    if (!supabase || !user || !prefs) return;
    setSaving(true);
    await supabase.from('notification_preferences').upsert(prefs, { onConflict: 'user_id' });
    setSaving(false);
    setStatusMsg('Notification preferences saved.');
  };

  const markRead = async (id: string) => {
    if (!supabase) return;
    await supabase.from('notifications').update({ is_read: true }).eq('id', id);
    await loadData();
  };

  return (
    <AppShell
      title="Notifications & Reminders"
      subtitle="Customize study reminders, browser alerts, and background Web Push."
    >
      <div className="space-y-6">
        {statusMsg && (
          <div className="rounded-xl border border-indigo-200 bg-indigo-50 dark:border-indigo-900 dark:bg-indigo-950/40 px-4 py-3 text-sm text-indigo-900 dark:text-indigo-200">
            {statusMsg}
          </div>
        )}

        <div className="grid gap-6 lg:grid-cols-2">
          {/* Device Push Status & Preferences */}
          <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
            <h2 className="font-display text-base font-bold flex items-center gap-2">
              <BellRing className="h-4 w-4 text-indigo-600" />
              Device &amp; Background Push
            </h2>

            <div className="rounded-xl bg-slate-50 dark:bg-slate-800/50 p-3.5 text-xs space-y-1.5">
              <p>
                Browser Support:{' '}
                <span className="font-semibold">
                  {pushSupported ? 'Supported (Service Worker + PushManager)' : 'Limited (In-app reminders only)'}
                </span>
              </p>
              <p>
                Permission Status: <span className="font-semibold capitalize">{permission}</span>
              </p>
              <p>
                VAPID Push Keys:{' '}
                <span className="font-semibold">
                  {vapidPublicKey ? 'Configured' : 'Not configured yet (add VAPID keys in .env.local)'}
                </span>
              </p>
              <p className="text-slate-500 flex items-start gap-1 pt-1">
                <Info className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                On iOS Safari, install STUDYVERSE to your Home Screen (PWA) first to receive Web Push alerts.
              </p>
            </div>

            <button
              type="button"
              onClick={() => void requestDevicePush()}
              className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
            >
              Enable Device Reminders
            </button>

            {prefs && (
              <div className="space-y-3 pt-2 border-t border-slate-100 dark:border-slate-800 text-sm">
                <label className="flex items-center justify-between">
                  <span>Enable reminders</span>
                  <input
                    type="checkbox"
                    checked={prefs.enabled}
                    onChange={(e) => setPrefs({ ...prefs, enabled: e.target.checked })}
                  />
                </label>
                <label className="flex items-center justify-between">
                  <span>Notification sound</span>
                  <input
                    type="checkbox"
                    checked={prefs.sound_enabled}
                    onChange={(e) => setPrefs({ ...prefs, sound_enabled: e.target.checked })}
                  />
                </label>
                <div className="flex items-center justify-between gap-3">
                  <span>Remind me before session (minutes)</span>
                  <input
                    type="number"
                    min={0}
                    max={120}
                    value={prefs.lead_minutes}
                    onChange={(e) => setPrefs({ ...prefs, lead_minutes: Number(e.target.value) })}
                    className="w-20 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2 py-1 text-xs"
                  />
                </div>
                <div className="flex items-center justify-between gap-3">
                  <span>Reminder frequency</span>
                  <select
                    value={prefs.reminder_frequency}
                    onChange={(e) =>
                      setPrefs({
                        ...prefs,
                        reminder_frequency: e.target.value as NotificationPreferences['reminder_frequency'],
                      })
                    }
                    className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1 text-xs"
                  >
                    <option value="every_session">Every Study Session</option>
                    <option value="daily_digest">Daily Digest</option>
                    <option value="critical_only">Missed &amp; Deadlines Only</option>
                  </select>
                </div>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void savePreferences()}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 px-4 py-2 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  Save Preferences
                </button>
              </div>
            )}
          </div>

          {/* Reminder Feed */}
          <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
            <h2 className="font-display text-base font-bold flex items-center gap-2">
              <Bell className="h-4 w-4 text-indigo-600" />
              Your Study Reminders
            </h2>
            {notifications.length === 0 ? (
              <p className="text-sm text-slate-500 py-8 text-center">
                No reminders scheduled yet. Create a study plan to automatically schedule session alerts.
              </p>
            ) : (
              <div className="space-y-2.5 max-h-[420px] overflow-y-auto">
                {notifications.map((n) => (
                  <div
                    key={n.id}
                    className={`rounded-xl border p-3.5 text-xs flex items-start justify-between gap-3 ${
                      n.is_read
                        ? 'border-slate-100 dark:border-slate-800 opacity-70'
                        : 'border-indigo-200 bg-indigo-50/40 dark:border-indigo-900 dark:bg-indigo-950/30'
                    }`}
                  >
                    <div>
                      <p className="font-semibold text-sm">{n.title}</p>
                      <p className="text-slate-600 dark:text-slate-300 mt-0.5">{n.body}</p>
                      <p className="text-[11px] text-slate-400 mt-1">
                        Scheduled: {new Date(n.scheduled_for).toLocaleString()}
                      </p>
                    </div>
                    {!n.is_read && (
                      <button
                        type="button"
                        onClick={() => void markRead(n.id)}
                        className="shrink-0 inline-flex items-center gap-1 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-2.5 py-1 font-semibold"
                      >
                        <Check className="h-3 w-3" /> Read
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </AppShell>
  );
}
