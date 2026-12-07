import React, { useEffect, useState } from 'react';
import { CheckCircle2, Loader2, Moon, Sun } from 'lucide-react';
import { AppShell } from '../components/AppShell';
import { InstallAppButton } from '../components/InstallAppButton';
import { useAuth } from '../contexts/AuthContext';
import { apiRequest } from '../lib/api';
import { supabase } from '../lib/supabase';
import type { KnowledgeLevel } from '../types/studyverse';

export function SettingsProfilePage() {
  const { user, profile, theme, setTheme, refreshProfile } = useAuth();

  const [fullName, setFullName] = useState(profile?.full_name || '');
  const [currentStudy, setCurrentStudy] = useState(profile?.current_study || '');
  const [educationLevel, setEducationLevel] = useState(profile?.education_level || '');
  const [subjects, setSubjects] = useState((profile?.target_subjects || []).join(', '));
  const [dailyHours, setDailyHours] = useState(String(profile?.daily_study_hours ?? 1.5));
  const [preferredLanguage, setPreferredLanguage] = useState(profile?.preferred_language || 'English');
  const [knowledgeLevel, setKnowledgeLevel] = useState<KnowledgeLevel>(profile?.knowledge_level || 'Beginner');

  const [saving, setSaving] = useState(false);
  const [savedToast, setSavedToast] = useState<string | null>(null);
  const [health, setHealth] = useState<{
    supabase: boolean;
    ai: boolean;
    aiModel: string | null;
    youtube: boolean;
    webPush: boolean;
  } | null>(null);

  useEffect(() => {
    void apiRequest<{ integrations: typeof health }>('/api/health', { requireAuth: false })
      .then((res) => setHealth(res.integrations))
      .catch(() => {});
  }, []);

  const handleSave = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!supabase || !user) return;
    setSaving(true);
    await supabase
      .from('profiles')
      .update({
        full_name: fullName.trim(),
        current_study: currentStudy.trim(),
        education_level: educationLevel.trim(),
        target_subjects: subjects.split(',').map((s) => s.trim()).filter(Boolean),
        daily_study_hours: Number(dailyHours) || 1.5,
        preferred_language: preferredLanguage,
        knowledge_level: knowledgeLevel,
      })
      .eq('id', user.id);

    await refreshProfile();
    setSaving(false);
    setSavedToast('Profile settings saved.');
    window.setTimeout(() => setSavedToast(null), 3000);
  };

  return (
    <AppShell title="Settings & Profile" subtitle="Manage your learning preferences, appearance, and integrations.">
      <div className="grid gap-6 lg:grid-cols-3">
        <form
          onSubmit={handleSave}
          className="lg:col-span-2 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4"
        >
          <h2 className="font-display text-base font-bold">Student Profile</h2>

          {savedToast && (
            <div className="flex items-center gap-2 rounded-xl bg-emerald-50 border border-emerald-200 px-3.5 py-2.5 text-xs font-semibold text-emerald-800">
              <CheckCircle2 className="h-4 w-4" />
              {savedToast}
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">Full Name</label>
              <input
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">Email</label>
              <input
                type="text"
                disabled
                value={user?.email || ''}
                className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 px-3 py-2 text-sm text-slate-500"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">Currently Studying</label>
              <input
                type="text"
                value={currentStudy}
                onChange={(e) => setCurrentStudy(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">Education Level</label>
              <input
                type="text"
                value={educationLevel}
                onChange={(e) => setEducationLevel(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">Subjects / Skills</label>
            <input
              type="text"
              value={subjects}
              onChange={(e) => setSubjects(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">Daily Hours</label>
              <input
                type="number"
                step="0.5"
                min="0.5"
                max="12"
                value={dailyHours}
                onChange={(e) => setDailyHours(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">Preferred Language</label>
              <select
                value={preferredLanguage}
                onChange={(e) => setPreferredLanguage(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
              >
                {['English', 'Hindi', 'Telugu', 'Tamil', 'Spanish', 'French'].map((l) => (
                  <option key={l} value={l}>
                    {l}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">Knowledge Level</label>
              <select
                value={knowledgeLevel}
                onChange={(e) => setKnowledgeLevel(e.target.value as KnowledgeLevel)}
                className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
              >
                <option value="Beginner">Beginner</option>
                <option value="Intermediate">Intermediate</option>
                <option value="Advanced">Advanced</option>
              </select>
            </div>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
          >
            {saving && <Loader2 className="h-4 w-4 animate-spin" />}
            Save Changes
          </button>
        </form>

        <div className="space-y-5">
          <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
            <h2 className="font-display text-base font-bold">Appearance</h2>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => void setTheme('light')}
                className={`flex items-center justify-center gap-2 rounded-xl border py-2.5 text-xs font-semibold ${
                  theme === 'light'
                    ? 'border-indigo-600 bg-indigo-50 text-indigo-700'
                    : 'border-slate-200 dark:border-slate-700'
                }`}
              >
                <Sun className="h-4 w-4" /> Light
              </button>
              <button
                type="button"
                onClick={() => void setTheme('dark')}
                className={`flex items-center justify-center gap-2 rounded-xl border py-2.5 text-xs font-semibold ${
                  theme === 'dark'
                    ? 'border-indigo-600 bg-indigo-950/60 text-indigo-300'
                    : 'border-slate-200 dark:border-slate-700'
                }`}
              >
                <Moon className="h-4 w-4" /> Dark
              </button>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
            <h2 className="font-display text-base font-bold">Install NEXORA STUDY App</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Install NEXORA STUDY directly on your phone or computer to open it like a native app from your home screen.
            </p>
            <InstallAppButton
              label="Download / Install App"
              variant="primary"
              hideWhenInstalled={false}
              className="w-full"
            />
          </div>

          <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-2.5">
            <h2 className="font-display text-base font-bold">Backend Integration Status</h2>
            {!health ? (
              <p className="text-xs text-slate-500">Checking backend services...</p>
            ) : (
              <ul className="space-y-2 text-xs">
                <li className="flex justify-between">
                  <span>Supabase Auth &amp; DB</span>
                  <span className={health.supabase ? 'text-emerald-600 font-semibold' : 'text-amber-600 font-semibold'}>
                    {health.supabase ? 'Configured' : 'Needs .env.local'}
                  </span>
                </li>
                <li className="flex justify-between">
                  <span>AI Mentor ({health.aiModel || 'Not set'})</span>
                  <span className={health.ai ? 'text-emerald-600 font-semibold' : 'text-amber-600 font-semibold'}>
                    {health.ai ? 'Configured' : 'Needs AI_API_KEY'}
                  </span>
                </li>
                <li className="flex justify-between">
                  <span>YouTube Data API v3</span>
                  <span className={health.youtube ? 'text-emerald-600 font-semibold' : 'text-slate-500'}>
                    {health.youtube ? 'Configured' : 'Search Link Fallback'}
                  </span>
                </li>
                <li className="flex justify-between">
                  <span>Web Push (VAPID)</span>
                  <span className={health.webPush ? 'text-emerald-600 font-semibold' : 'text-slate-500'}>
                    {health.webPush ? 'Configured' : 'In-App / Local Alerts'}
                  </span>
                </li>
              </ul>
            )}
          </div>
        </div>
      </div>
    </AppShell>
  );
}
