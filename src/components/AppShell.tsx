import React, { useEffect, useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import {
  Bell,
  BookOpen,
  CalendarDays,
  Compass,
  FileSearch,
  GraduationCap,
  HelpCircle,
  LayoutDashboard,
  Library,
  LogOut,
  Menu,
  Moon,
  Settings,
  Sparkles,
  Sun,
  TrendingUp,
  X,
  Youtube,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { playNotificationChime, showLocalNotification } from '../lib/notifications';
import { supabase } from '../lib/supabase';
import type { NotificationItem, NotificationPreferences } from '../types/studyverse';
import { InstallAppButton } from './InstallAppButton';

const NAV_ITEMS = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/planner', label: 'AI Study Planner', icon: Sparkles },
  { to: '/timetable', label: 'My Timetable', icon: CalendarDays },
  { to: '/teacher', label: 'AI Personal Teacher', icon: GraduationCap },
  { to: '/understand', label: 'Understand My Answer', icon: FileSearch },
  { to: '/quizzes', label: 'Quiz Centre', icon: HelpCircle },
  { to: '/progress', label: 'Progress Tracker', icon: TrendingUp },
  { to: '/resources', label: 'YouTube Resources', icon: Youtube },
  { to: '/library', label: 'My Learning Library', icon: Library },
  { to: '/career', label: 'Career Guidance', icon: Compass },
  { to: '/notifications', label: 'Notifications', icon: Bell },
  { to: '/settings', label: 'Settings & Profile', icon: Settings },
];

export function AppShell({
  title,
  subtitle,
  actions,
  children,
}: {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
}) {
  const { user, profile, theme, setTheme, signOut } = useAuth();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    if (!supabase || !user) return;
    let active = true;

    const loadUnread = async () => {
      const nowIso = new Date().toISOString();
      const [countRes, dueRes, prefsRes] = await Promise.all([
        supabase!
          .from('notifications')
          .select('id', { count: 'exact', head: true })
          .eq('user_id', user.id)
          .eq('is_read', false),
        supabase!
          .from('notifications')
          .select('id, title, body, action_url, notification_type')
          .eq('user_id', user.id)
          .eq('is_read', false)
          .is('sent_at', null)
          .lte('scheduled_for', nowIso)
          .order('scheduled_for', { ascending: true })
          .limit(3),
        supabase!.from('notification_preferences').select('*').eq('user_id', user.id).maybeSingle(),
      ]);

      if (!active) return;
      if (typeof countRes.count === 'number') {
        setUnreadCount(countRes.count);
      }

      const dueItems = (dueRes.data || []) as Pick<
        NotificationItem,
        'id' | 'title' | 'body' | 'action_url' | 'notification_type'
      >[];
      const pref = prefsRes.data as NotificationPreferences | null;

      if (dueItems.length > 0 && (pref ? pref.enabled : true)) {
        const eligible = dueItems.filter((item) => {
          if (!pref) return true;
          if (pref.reminder_frequency === 'critical_only') {
            return (
              item.notification_type === 'missed_session' ||
              item.notification_type === 'quiz_reminder' ||
              item.notification_type === 'goal_completed' ||
              item.notification_type === 'system'
            );
          }
          if (item.notification_type === 'missed_session' && !pref.missed_session_alerts) return false;
          if (
            (item.notification_type === 'quiz_reminder' ||
              item.notification_type === 'revision_reminder') &&
            !pref.quiz_reminders
          ) {
            return false;
          }
          return true;
        });

        if (eligible.length > 0) {
          await supabase!
            .from('notifications')
            .update({ sent_at: nowIso })
            .in(
              'id',
              eligible.map((item) => item.id)
            );

          if (pref ? pref.sound_enabled : true) {
            playNotificationChime();
          }

          for (const item of eligible) {
            await showLocalNotification(item.title, {
              body: item.body,
              url: item.action_url || '/notifications',
              tag: `studyverse-${item.id}`,
            });
          }
        }
      }
    };

    void loadUnread();
    const timer = window.setInterval(loadUnread, 30000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [user]);

  const handleSignOut = async () => {
    await signOut();
    navigate('/login');
  };

  const displayName = profile?.full_name || user?.email?.split('@')[0] || 'Student';

  const SidebarContent = (
    <div className="flex h-full flex-col justify-between bg-white dark:bg-slate-900 border-r border-slate-200/80 dark:border-slate-800">
      <div>
        <div className="flex items-center justify-between px-5 py-5 border-b border-slate-100 dark:border-slate-800">
          <NavLink to="/dashboard" className="flex items-center gap-2.5" onClick={() => setMobileOpen(false)}>
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-sm">
              <BookOpen className="h-5 w-5" />
            </div>
            <div>
              <span className="font-display text-base font-bold tracking-tight text-slate-900 dark:text-white">
                STUDYVERSE
              </span>
              <span className="block text-[11px] font-medium text-indigo-600 dark:text-indigo-400">
                AI Study Mentor
              </span>
            </div>
          </NavLink>
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="lg:hidden rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
            aria-label="Close navigation menu"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="p-3 space-y-1 overflow-y-auto max-h-[calc(100vh-170px)]">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  `flex items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-medium transition-all duration-150 ${
                    isActive
                      ? 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300'
                      : 'text-slate-600 hover:translate-x-1 hover:bg-slate-100/80 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800/70 dark:hover:text-slate-100'
                  }`
                }
              >
                <span className="flex items-center gap-3">
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{item.label}</span>
                </span>
                {item.to === '/notifications' && unreadCount > 0 && (
                  <span className="inline-flex items-center justify-center rounded-full bg-indigo-600 px-2 py-0.5 text-[11px] font-semibold text-white">
                    {unreadCount}
                  </span>
                )}
              </NavLink>
            );
          })}
        </nav>
      </div>

      <div className="border-t border-slate-100 dark:border-slate-800 p-3 space-y-2">
        <div className="flex items-center justify-between rounded-xl bg-slate-50 dark:bg-slate-800/60 px-3 py-2.5">
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">{displayName}</p>
            <p className="truncate text-xs text-slate-500 dark:text-slate-400">
              {profile?.knowledge_level || 'Beginner'} • {profile?.preferred_language || 'English'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => void setTheme(theme === 'dark' ? 'light' : 'dark')}
            className="rounded-lg p-2 text-slate-500 hover:bg-white dark:hover:bg-slate-700 hover:text-indigo-600 transition-colors"
            title={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
            aria-label="Toggle color theme"
          >
            {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
        </div>

        <InstallAppButton label="Download App" variant="sidebar" />

        <button
          type="button"
          onClick={handleSignOut}
          className="flex w-full items-center gap-2.5 rounded-xl px-3.5 py-2 text-sm font-medium text-slate-600 hover:bg-rose-50 hover:text-rose-700 dark:text-slate-400 dark:hover:bg-rose-950/40 dark:hover:text-rose-300 transition-colors"
        >
          <LogOut className="h-4 w-4" />
          <span>Sign Out</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block lg:w-64 lg:shrink-0 sticky top-0 h-screen">
        {SidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative w-72 max-w-[85vw] h-full z-10">{SidebarContent}</div>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 border-b border-slate-200/80 dark:border-slate-800 bg-white/90 dark:bg-slate-900/90 backdrop-blur-md">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-3.5 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                className="lg:hidden rounded-xl border border-slate-200 dark:border-slate-700 p-2 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                aria-label="Open navigation menu"
              >
                <Menu className="h-5 w-5" />
              </button>
              <div className="min-w-0">
                <h1 className="font-display text-lg sm:text-xl font-bold truncate text-slate-900 dark:text-white">
                  {title}
                </h1>
                {subtitle && (
                  <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 truncate">
                    {subtitle}
                  </p>
                )}
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <InstallAppButton label="Get App" variant="compact" />
              {actions}
            </div>
          </div>
        </header>

        <main className="flex-1 mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8 py-6 pb-20 lg:pb-8">
          {children}
        </main>
      </div>
    </div>
  );
}
