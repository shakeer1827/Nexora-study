import { useCallback, useEffect, useState } from 'react';
import { Bell, BellRing, Check, CheckCheck, Info, Loader2, Send, Volume2 } from 'lucide-react';
import { AppShell } from '../components/AppShell';
import { useAuth } from '../contexts/AuthContext';
import { apiRequest } from '../lib/api';
import {
  getExistingPushSubscription,
  playNotificationChime,
  showLocalNotification,
  urlBase64ToUint8Array,
} from '../lib/notifications';
import { supabase } from '../lib/supabase';
import type { NotificationItem, NotificationPreferences } from '../types/studyverse';

interface StatusNotice {
  tone: 'info' | 'success' | 'error';
  text: string;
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
  const [pushSubscribed, setPushSubscribed] = useState(false);
  const [status, setStatus] = useState<StatusNotice | null>(null);
  const [saving, setSaving] = useState(false);
  const [enablingPush, setEnablingPush] = useState(false);
  const [testingAlert, setTestingAlert] = useState(false);

  const loadData = useCallback(async () => {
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

    if (nRes.error) {
      setStatus({ tone: 'error', text: `Could not load reminders: ${nRes.error.message}` });
    } else {
      setNotifications((nRes.data || []) as NotificationItem[]);
    }

    if (pRes.error) {
      setStatus({ tone: 'error', text: `Could not load notification preferences: ${pRes.error.message}` });
    }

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
  }, [user]);

  useEffect(() => {
    void loadData();

    if (typeof Notification !== 'undefined') {
      setPermission(Notification.permission);
    }

    void getExistingPushSubscription().then((sub) => {
      setPushSubscribed(Boolean(sub));
    });

    void apiRequest<{ integrations?: { vapidPublicKey?: string | null } }>('/api/health', {
      requireAuth: false,
    })
      .then((h) => {
        if (h.integrations?.vapidPublicKey) setVapidPublicKey(h.integrations.vapidPublicKey);
      })
      .catch(() => {});
  }, [loadData]);

  const requestDevicePush = async () => {
    setStatus(null);

    if (typeof window === 'undefined' || !('Notification' in window)) {
      setStatus({
        tone: 'info',
        text: 'This browser does not support device notifications. In-app reminders will still appear here.',
      });
      return;
    }

    setEnablingPush(true);
    try {
      const perm =
        Notification.permission === 'granted' ? 'granted' : await Notification.requestPermission();
      setPermission(perm);

      if (perm !== 'granted') {
        setStatus({
          tone: 'error',
          text: 'Notification permission was blocked or dismissed. Allow notifications for NEXORA STUDY in your browser settings, then tap Enable Device Reminders again.',
        });
        return;
      }

      if (prefs?.sound_enabled) {
        playNotificationChime();
      }

      if (!pushSupported || !vapidPublicKey) {
        const localRes = await showLocalNotification('NEXORA STUDY Notifications Ready', {
          body: 'Device alerts are enabled for your study sessions.',
          url: '/notifications',
          tag: 'studyverse-ready',
        });

        setStatus({
          tone: localRes.ok ? 'success' : 'info',
          text: localRes.ok
            ? 'Device reminders are active on this browser.'
            : localRes.error || 'Permission granted! In-app reminders are active.',
        });
        return;
      }

      let reg = await navigator.serviceWorker.getRegistration();
      if (!reg) {
        reg = await navigator.serviceWorker.register('/sw.js');
      }
      reg = await navigator.serviceWorker.ready;

      const appServerKey = urlBase64ToUint8Array(vapidPublicKey);
      let sub = await reg.pushManager.getSubscription();
      if (sub) {
        // Re-subscribe if server VAPID key changed so stale subscriptions don't fail silently
        try {
          const existingKey = sub.options?.applicationServerKey;
          if (existingKey) {
            const existingBytes = new Uint8Array(existingKey);
            const mismatch =
              existingBytes.length !== appServerKey.length ||
              existingBytes.some((byte, idx) => byte !== appServerKey[idx]);
            if (mismatch) {
              await sub.unsubscribe();
              sub = null;
            }
          }
        } catch {
          // Keep existing subscription if comparison isn't exposed by browser
        }
      }

      if (!sub) {
        sub = await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: appServerKey.buffer as ArrayBuffer,
        });
      }

      const subJson = sub.toJSON();
      if (supabase && user && subJson.endpoint && subJson.keys?.p256dh && subJson.keys?.auth) {
        const { error: subErr } = await supabase.from('push_subscriptions').upsert(
          {
            user_id: user.id,
            endpoint: subJson.endpoint,
            p256dh: subJson.keys.p256dh,
            auth: subJson.keys.auth,
            user_agent: navigator.userAgent,
          },
          { onConflict: 'user_id,endpoint' }
        );
        if (subErr) {
          throw new Error(`Could not save push subscription: ${subErr.message}`);
        }
      }

      setPushSubscribed(true);

      let pushDispatched = false;
      try {
        await apiRequest('/api/push/test', {
          method: 'POST',
          body: {
            subscription: subJson,
            title: 'NEXORA STUDY Push Connected',
            message: 'Your study session reminders are active on this device.',
            url: '/notifications',
          },
        });
        pushDispatched = true;
      } catch {
        // If remote push relay fails temporarily, still verify notification via Service Worker
        const localRes = await showLocalNotification('NEXORA STUDY Push Connected', {
          body: 'Device reminders are active on this device.',
          url: '/notifications',
          tag: 'studyverse-push-connected',
        });
        pushDispatched = localRes.ok;
      }

      setStatus({
        tone: 'success',
        text: pushDispatched
          ? 'Background Web Push enabled and test notification sent to your device!'
          : 'Background Web Push enabled on this device!',
      });
    } catch (err) {
      // Fallback to Service Worker local notification if PushManager fails (e.g. Brave/private mode)
      const localRes = await showLocalNotification('NEXORA STUDY Device Alerts Ready', {
        body: 'Foreground & Service Worker study reminders are active.',
        url: '/notifications',
      });
      setStatus({
        tone: localRes.ok ? 'info' : 'error',
        text: localRes.ok
          ? `Device alerts enabled via Service Worker (${err instanceof Error ? err.message : 'background push unavailable in this browser'}).`
          : err instanceof Error
            ? err.message
            : 'Could not complete device notification setup.',
      });
    } finally {
      setEnablingPush(false);
    }
  };

  const sendTestAlert = async () => {
    setStatus(null);
    setTestingAlert(true);
    try {
      if (prefs?.sound_enabled) {
        playNotificationChime();
      }

      const existingSub = await getExistingPushSubscription();
      if (existingSub && vapidPublicKey) {
        try {
          await apiRequest('/api/push/test', {
            method: 'POST',
            body: {
              subscription: existingSub.toJSON(),
              title: 'NEXORA STUDY Test Reminder',
              message: 'Everything is working! Your study session alerts will look like this.',
              url: '/notifications',
            },
          });
          setStatus({ tone: 'success', text: 'Test Web Push notification sent to this device!' });
          return;
        } catch {
          // Fallback to local ServiceWorker notification below
        }
      }

      const localRes = await showLocalNotification('NEXORA STUDY Test Reminder', {
        body: 'Everything is working! Your study session alerts will look like this.',
        url: '/notifications',
        tag: 'studyverse-test',
      });

      if (localRes.ok) {
        setStatus({ tone: 'success', text: 'Test notification shown on your device!' });
      } else {
        setStatus({
          tone: 'error',
          text: localRes.error || 'Grant browser notification permission first using Enable Device Reminders.',
        });
      }
    } finally {
      setTestingAlert(false);
    }
  };

  const savePreferences = async () => {
    if (!supabase || !user || !prefs) return;
    setSaving(true);
    setStatus(null);

    const parsedLead = Number.isFinite(prefs.lead_minutes)
      ? Math.min(120, Math.max(0, Math.round(prefs.lead_minutes)))
      : 10;

    const payload: NotificationPreferences & { updated_at: string } = {
      user_id: user.id,
      enabled: Boolean(prefs.enabled),
      lead_minutes: parsedLead,
      sound_enabled: Boolean(prefs.sound_enabled),
      reminder_frequency: prefs.reminder_frequency,
      daily_summary_time: prefs.daily_summary_time || '21:00',
      missed_session_alerts: Boolean(prefs.missed_session_alerts ?? true),
      quiz_reminders: Boolean(prefs.quiz_reminders ?? true),
      updated_at: new Date().toISOString(),
    };

    const { data, error } = await supabase
      .from('notification_preferences')
      .upsert(payload, { onConflict: 'user_id' })
      .select('*')
      .single();

    setSaving(false);

    if (error) {
      setStatus({ tone: 'error', text: `Failed to save preferences: ${error.message}` });
      return;
    }

    if (data) {
      setPrefs(data as NotificationPreferences);
    } else {
      setPrefs(payload);
    }

    if (payload.enabled && payload.sound_enabled) {
      playNotificationChime();
    }

    setStatus({ tone: 'success', text: 'Notification preferences saved.' });
  };

  const markRead = async (id: string) => {
    if (!supabase) return;
    const { error } = await supabase.from('notifications').update({ is_read: true }).eq('id', id);
    if (error) {
      setStatus({ tone: 'error', text: `Could not update reminder: ${error.message}` });
      return;
    }
    await loadData();
  };

  const markAllRead = async () => {
    if (!supabase || !user) return;
    const { error } = await supabase
      .from('notifications')
      .update({ is_read: true })
      .eq('user_id', user.id)
      .eq('is_read', false);
    if (error) {
      setStatus({ tone: 'error', text: `Could not mark all reminders read: ${error.message}` });
      return;
    }
    await loadData();
  };

  const unreadCount = notifications.filter((n) => !n.is_read).length;

  const bannerClasses =
    status?.tone === 'error'
      ? 'border-rose-200 bg-rose-50 text-rose-900 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-200'
      : status?.tone === 'success'
        ? 'border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200'
        : 'border-indigo-200 bg-indigo-50 text-indigo-900 dark:border-indigo-900 dark:bg-indigo-950/40 dark:text-indigo-200';

  return (
    <AppShell
      title="Notifications & Reminders"
      subtitle="Customize study reminders, browser alerts, and background Web Push."
    >
      <div className="space-y-6">
        {status && (
          <div className={`rounded-xl border px-4 py-3 text-sm ${bannerClasses}`}>
            {status.text}
          </div>
        )}

        <div className="grid gap-6 lg:grid-cols-2">
          {/* Device Push Status & Preferences */}
          <div className="rounded-2xl border border-indigo-200/75 dark:border-indigo-900/50 bg-gradient-to-br from-white via-white to-indigo-50/40 dark:from-slate-900 dark:to-indigo-950/20 p-5 space-y-4">
            <h2 className="font-display text-base font-bold flex items-center gap-2">
              <BellRing className="h-4 w-4 text-indigo-600" />
              Device &amp; Background Push
            </h2>

            <div className="rounded-xl border border-indigo-100/80 dark:border-indigo-900/40 bg-indigo-50/45 dark:bg-slate-800/60 p-3.5 text-xs space-y-1.5">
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
                Background Web Push:{' '}
                <span className="font-semibold">
                  {pushSubscribed
                    ? 'Active on this device'
                    : vapidPublicKey
                      ? 'Ready to enable (tap Enable Device Reminders)'
                      : 'Foreground & Service Worker alerts active'}
                </span>
              </p>
              <p className="text-slate-500 flex items-start gap-1 pt-1">
                <Info className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                On iOS Safari, install NEXORA STUDY to your Home Screen (PWA) first to receive Web Push alerts.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                disabled={enablingPush}
                onClick={() => void requestDevicePush()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
              >
                {enablingPush && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                {pushSubscribed ? 'Re-sync Device Reminders' : 'Enable Device Reminders'}
              </button>

              {permission === 'granted' && (
                <button
                  type="button"
                  disabled={testingAlert}
                  onClick={() => void sendTestAlert()}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 dark:border-indigo-800 bg-indigo-50/60 dark:bg-indigo-950/30 px-3.5 py-2 text-xs font-semibold text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100 dark:hover:bg-indigo-900/40 disabled:opacity-60"
                >
                  {testingAlert ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
                  Send Test Alert
                </button>
              )}
            </div>

            {prefs && (
              <div className="space-y-3 pt-2 border-t border-slate-100 dark:border-slate-800 text-sm">
                <label className="flex items-center justify-between cursor-pointer">
                  <span>Enable reminders</span>
                  <input
                    type="checkbox"
                    checked={prefs.enabled}
                    onChange={(e) => setPrefs({ ...prefs, enabled: e.target.checked })}
                  />
                </label>
                <label className="flex items-center justify-between cursor-pointer">
                  <span className="inline-flex items-center gap-1.5">
                    <Volume2 className="h-3.5 w-3.5 text-slate-400" />
                    Notification sound
                  </span>
                  <input
                    type="checkbox"
                    checked={prefs.sound_enabled}
                    onChange={(e) => setPrefs({ ...prefs, sound_enabled: e.target.checked })}
                  />
                </label>
                <label className="flex items-center justify-between cursor-pointer">
                  <span>Missed session alerts</span>
                  <input
                    type="checkbox"
                    checked={prefs.missed_session_alerts}
                    onChange={(e) => setPrefs({ ...prefs, missed_session_alerts: e.target.checked })}
                  />
                </label>
                <label className="flex items-center justify-between cursor-pointer">
                  <span>Quiz &amp; revision reminders</span>
                  <input
                    type="checkbox"
                    checked={prefs.quiz_reminders}
                    onChange={(e) => setPrefs({ ...prefs, quiz_reminders: e.target.checked })}
                  />
                </label>
                <div className="flex items-center justify-between gap-3">
                  <span>Remind me before session (minutes)</span>
                  <input
                    type="number"
                    min={0}
                    max={120}
                    value={Number.isFinite(prefs.lead_minutes) ? prefs.lead_minutes : 0}
                    onChange={(e) => {
                      const raw = e.target.value;
                      const parsed = raw === '' ? 0 : Math.min(120, Math.max(0, Number(raw)));
                      setPrefs({ ...prefs, lead_minutes: Number.isNaN(parsed) ? 10 : parsed });
                    }}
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
                <div className="flex items-center justify-between gap-3">
                  <span>Daily summary time</span>
                  <input
                    type="time"
                    value={(prefs.daily_summary_time || '21:00').slice(0, 5)}
                    onChange={(e) => setPrefs({ ...prefs, daily_summary_time: e.target.value || '21:00' })}
                    className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1 text-xs"
                  />
                </div>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void savePreferences()}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 px-4 py-2 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-60"
                >
                  {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  Save Preferences
                </button>
              </div>
            )}
          </div>

          {/* Reminder Feed */}
          <div className="rounded-2xl border border-violet-200/70 dark:border-violet-900/50 bg-gradient-to-br from-white via-white to-violet-50/35 dark:from-slate-900 dark:to-violet-950/15 p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-base font-bold flex items-center gap-2">
                <Bell className="h-4 w-4 text-indigo-600" />
                Your Study Reminders
              </h2>
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={() => void markAllRead()}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1 text-[11px] font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  <CheckCheck className="h-3 w-3" />
                  Mark all read ({unreadCount})
                </button>
              )}
            </div>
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
