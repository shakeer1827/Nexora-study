import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertCircle, BookOpen, Loader2, Sparkles } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { supabase } from '../lib/supabase';
import type { KnowledgeLevel } from '../types/studyverse';

const EDUCATION_LEVELS = [
  'High School',
  'Undergraduate / College',
  'Postgraduate',
  'Self-Taught / Career Switcher',
  'Competitive Exam Preparation',
];

const LANGUAGES = ['English', 'Hindi', 'Telugu', 'Tamil', 'Spanish', 'French'];

export function OnboardingPage() {
  const { user, profile, refreshProfile } = useAuth();
  const navigate = useNavigate();

  const [fullName, setFullName] = useState(profile?.full_name || '');
  const [currentStudy, setCurrentStudy] = useState(profile?.current_study || '');
  const [educationLevel, setEducationLevel] = useState(profile?.education_level || EDUCATION_LEVELS[1]);
  const [subjectsText, setSubjectsText] = useState((profile?.target_subjects || []).join(', '));
  const [dailyHours, setDailyHours] = useState(String(profile?.daily_study_hours ?? 1.5));
  const [preferredLanguage, setPreferredLanguage] = useState(profile?.preferred_language || 'English');
  const [knowledgeLevel, setKnowledgeLevel] = useState<KnowledgeLevel>(profile?.knowledge_level || 'Beginner');

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (profile) {
      setFullName((prev) => prev || profile.full_name || '');
      setCurrentStudy((prev) => prev || profile.current_study || '');
      if (profile.education_level) setEducationLevel(profile.education_level);
      if (profile.target_subjects?.length) setSubjectsText(profile.target_subjects.join(', '));
      if (profile.daily_study_hours) setDailyHours(String(profile.daily_study_hours));
      if (profile.preferred_language) setPreferredLanguage(profile.preferred_language);
      if (profile.knowledge_level) setKnowledgeLevel(profile.knowledge_level);
    }
  }, [profile]);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!supabase || !user) {
      setErrorMsg('You must be signed in to save onboarding preferences.');
      return;
    }

    if (!fullName.trim() || !currentStudy.trim() || !subjectsText.trim()) {
      setErrorMsg('Please fill in your name, what you are currently studying, and at least one subject or skill.');
      return;
    }

    const parsedHours = Math.min(12, Math.max(0.5, Number(dailyHours) || 1.5));
    const targetSubjects = subjectsText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    setSubmitting(true);
    try {
      const { error } = await supabase.from('profiles').upsert(
        {
          id: user.id,
          email: user.email ?? '',
          full_name: fullName.trim(),
          current_study: currentStudy.trim(),
          education_level: educationLevel,
          target_subjects: targetSubjects,
          daily_study_hours: parsedHours,
          preferred_language: preferredLanguage,
          knowledge_level: knowledgeLevel,
          onboarding_completed: true,
        },
        { onConflict: 'id' }
      );

      if (error) {
        setErrorMsg(error.message);
        return;
      }

      // Seed subject rows for quick planner selection
      for (const subjectName of targetSubjects) {
        const { data: existing } = await supabase
          .from('subjects')
          .select('id')
          .eq('user_id', user.id)
          .eq('name', subjectName)
          .maybeSingle();

        if (!existing) {
          await supabase.from('subjects').insert({
            user_id: user.id,
            name: subjectName,
            target_level: knowledgeLevel,
          });
        }
      }

      await refreshProfile();
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save your preferences.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 px-4 py-10">
      <div className="mx-auto max-w-2xl space-y-6">
        <div className="text-center">
          <div className="inline-flex items-center gap-2 rounded-full bg-indigo-50 dark:bg-indigo-950/60 px-3.5 py-1 text-xs font-semibold text-indigo-700 dark:text-indigo-300">
            <Sparkles className="h-3.5 w-3.5" />
            Personalize Your Study Mentor
          </div>
          <h1 className="mt-3 font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white flex items-center justify-center gap-2">
            <BookOpen className="h-6 w-6 text-indigo-600" />
            Tell NEXORA STUDY how you learn best
          </h1>
          <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
            Your answers help us build realistic study timetables and explain topics at the right pace.
          </p>
        </div>

        <form
          onSubmit={handleSubmit}
          className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8 shadow-xs space-y-5"
        >
          {errorMsg && (
            <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-200">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          <div className="grid gap-5 sm:grid-cols-2">
            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
                1. What is your name?
              </label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Your full name"
                className="mt-1.5 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
                2. What are you currently studying?
              </label>
              <input
                type="text"
                required
                value={currentStudy}
                onChange={(e) => setCurrentStudy(e.target.value)}
                placeholder="e.g., B.Tech CSE, Class 12 Science, Web Dev"
                className="mt-1.5 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm"
              />
            </div>
          </div>

          <div className="grid gap-5 sm:grid-cols-2">
            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
                3. What is your education level?
              </label>
              <select
                value={educationLevel}
                onChange={(e) => setEducationLevel(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm"
              >
                {EDUCATION_LEVELS.map((lvl) => (
                  <option key={lvl} value={lvl}>
                    {lvl}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
                5. How many hours can you study daily?
              </label>
              <input
                type="number"
                step="0.5"
                min="0.5"
                max="12"
                value={dailyHours}
                onChange={(e) => setDailyHours(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
              4. What subjects or skills do you want to learn? (comma-separated)
            </label>
            <input
              type="text"
              required
              value={subjectsText}
              onChange={(e) => setSubjectsText(e.target.value)}
              placeholder="e.g., Python, Data Structures, Calculus"
              className="mt-1.5 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm"
            />
          </div>

          <div className="grid gap-5 sm:grid-cols-2">
            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
                6. Preferred learning language
              </label>
              <select
                value={preferredLanguage}
                onChange={(e) => setPreferredLanguage(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm"
              >
                {LANGUAGES.map((lang) => (
                  <option key={lang} value={lang}>
                    {lang}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
                7. Current knowledge level
              </label>
              <div className="mt-1.5 grid grid-cols-3 gap-2">
                {(['Beginner', 'Intermediate', 'Advanced'] as KnowledgeLevel[]).map((lvl) => (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => setKnowledgeLevel(lvl)}
                    className={`rounded-xl border px-2.5 py-2 text-xs font-semibold transition-colors ${
                      knowledgeLevel === lvl
                        ? 'border-indigo-600 bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300'
                        : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    {lvl}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-3 text-sm font-semibold text-white shadow-xs hover:bg-indigo-700 disabled:opacity-60 transition-colors"
          >
            {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
            Save Profile &amp; Enter NEXORA STUDY
          </button>
        </form>
      </div>
    </div>
  );
}
