import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  CalendarPlus,
  CheckCircle2,
  Clock,
  Edit3,
  Loader2,
  PauseCircle,
  PlayCircle,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { AppShell } from '../components/AppShell';
import { AISetupNotice } from '../components/SetupBanner';
import { useAuth } from '../contexts/AuthContext';
import { ApiClientError, apiRequest } from '../lib/api';
import { supabase } from '../lib/supabase';
import type { KnowledgeLevel, LearningGoal } from '../types/studyverse';

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

interface PlannedSessionDraft {
  dayNumber: number;
  session_date: string;
  start_time: string;
  end_time: string;
  subject: string;
  topic: string;
  learning_objectives: string[];
  recommended_resources: Array<{ type: string; label: string; url?: string }>;
  break_minutes: number;
  quiz_available: boolean;
}

export function StudyPlannerPage() {
  const { user, profile } = useAuth();
  const navigate = useNavigate();

  const [goalTitle, setGoalTitle] = useState('');
  const [subject, setSubject] = useState(profile?.target_subjects?.[0] || '');
  const [durationDays, setDurationDays] = useState(10);
  const [startTime, setStartTime] = useState('19:00');
  const [endTime, setEndTime] = useState('20:00');
  const [dailyMinutes, setDailyMinutes] = useState(60);
  const [includeBreaks, setIncludeBreaks] = useState(true);
  const [availableDays, setAvailableDays] = useState<string[]>(WEEKDAYS);
  const [knowledgeLevel, setKnowledgeLevel] = useState<KnowledgeLevel>(profile?.knowledge_level || 'Beginner');
  const [startDate, setStartDate] = useState(new Date().toISOString().slice(0, 10));
  const [syllabusTopics, setSyllabusTopics] = useState('');
  const [enableReminders, setEnableReminders] = useState(true);
  const [expandedDayIdx, setExpandedDayIdx] = useState<number | null>(null);

  const [generating, setGenerating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [aiMissingMsg, setAiMissingMsg] = useState<string | null>(null);
  const [rationale, setRationale] = useState<string>('');
  const [draftSessions, setDraftSessions] = useState<PlannedSessionDraft[]>([]);
  const [existingGoals, setExistingGoals] = useState<LearningGoal[]>([]);

  const loadGoals = async () => {
    if (!supabase || !user) return;
    const { data } = await supabase
      .from('learning_goals')
      .select('*')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false });
    setExistingGoals((data || []) as LearningGoal[]);
  };

  useEffect(() => {
    void loadGoals();
  }, [user]);

  const toggleDay = (day: string) => {
    setAvailableDays((prev) =>
      prev.includes(day) ? (prev.length > 1 ? prev.filter((d) => d !== day) : prev) : [...prev, day]
    );
  };

  const handleGenerate = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setErrorMsg(null);
    setAiMissingMsg(null);

    if (!goalTitle.trim() || !subject.trim()) {
      setErrorMsg('Please enter both your learning goal and subject.');
      return;
    }

    setGenerating(true);
    try {
      const res = await apiRequest<{ rationale: string; sessions: PlannedSessionDraft[] }>('/api/ai/plan', {
        method: 'POST',
        body: {
          goalTitle: goalTitle.trim(),
          subject: subject.trim(),
          durationDays,
          dailyMinutes,
          startTime,
          endTime,
          includeBreaks,
          availableDays,
          knowledgeLevel,
          preferredLanguage: profile?.preferred_language || 'English',
          startDate,
          syllabusTopics: syllabusTopics.trim(),
        },
      });

      setRationale(res.rationale);
      setDraftSessions(res.sessions);
      setExpandedDayIdx(null);
    } catch (err) {
      if (err instanceof ApiClientError && err.code === 'AI_NOT_CONFIGURED') {
        setAiMissingMsg(err.message);
      } else {
        setErrorMsg(err instanceof Error ? err.message : 'Failed to generate study plan.');
      }
    } finally {
      setGenerating(false);
    }
  };

  const updateDraftSession = (index: number, patch: Partial<PlannedSessionDraft>) => {
    setDraftSessions((prev) =>
      prev.map((item, idx) => (idx === index ? { ...item, ...patch } : item))
    );
  };

  const removeDraftSession = (index: number) => {
    setDraftSessions((prev) =>
      prev
        .filter((_, idx) => idx !== index)
        .map((item, idx) => ({ ...item, dayNumber: idx + 1 }))
    );
    setExpandedDayIdx(null);
  };

  const addCustomDraftDay = () => {
    setDraftSessions((prev) => {
      const last = prev[prev.length - 1];
      const nextDateObj = new Date(`${(last?.session_date || startDate)}T00:00:00`);
      if (last) nextDateObj.setDate(nextDateObj.getDate() + 1);
      const nextDate = nextDateObj.toISOString().slice(0, 10);
      return [
        ...prev,
        {
          dayNumber: prev.length + 1,
          session_date: nextDate,
          start_time: startTime,
          end_time: endTime,
          subject: subject.trim() || 'Study',
          topic: `${subject.trim() || 'Topic'} — Custom Syllabus Topic`,
          learning_objectives: ['Review core concepts and practice examples'],
          recommended_resources: [],
          break_minutes: includeBreaks ? (dailyMinutes >= 60 ? 10 : 5) : 0,
          quiz_available: true,
        },
      ];
    });
  };

  const handleSavePlan = async () => {
    if (!supabase || !user || draftSessions.length === 0) return;
    if (draftSessions.some((s) => !s.topic.trim())) {
      setErrorMsg('Please make sure every study day has a topic title before saving.');
      return;
    }
    setSaving(true);
    setErrorMsg(null);

    try {
      const actualStartDate = draftSessions[0]?.session_date || startDate;
      const targetEndDate = draftSessions[draftSessions.length - 1]?.session_date || actualStartDate;
      const actualDays = draftSessions.length;

      const { data: goalData, error: goalErr } = await supabase
        .from('learning_goals')
        .insert({
          user_id: user.id,
          title: goalTitle.trim(),
          subject_name: subject.trim(),
          knowledge_level: knowledgeLevel,
          duration_days: actualDays,
          daily_minutes: dailyMinutes,
          preferred_start_time: startTime,
          preferred_end_time: endTime,
          include_breaks: includeBreaks,
          available_days: availableDays,
          start_date: actualStartDate,
          target_end_date: targetEndDate,
          status: 'active',
        })
        .select('*')
        .single();

      if (goalErr || !goalData) throw new Error(goalErr?.message || 'Could not create learning goal.');

      const { data: scheduleData, error: schedErr } = await supabase
        .from('study_schedules')
        .insert({
          user_id: user.id,
          goal_id: goalData.id,
          title: `${subject.trim()} — ${actualDays}-Day Plan`,
          timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
          notifications_enabled: enableReminders,
          ai_rationale: rationale,
        })
        .select('*')
        .single();

      if (schedErr || !scheduleData) throw new Error(schedErr?.message || 'Could not save study schedule.');

      // Create topics + study_sessions + scheduled notifications
      for (let i = 0; i < draftSessions.length; i += 1) {
        const s = draftSessions[i];
        const cleanTopic = s.topic.trim();
        const lang = profile?.preferred_language || 'English';
        const langSuffix = lang.toLowerCase() !== 'english' ? ` ${lang}` : '';
        const ytUrl = `https://www.youtube.com/results?search_query=${encodeURIComponent(`${s.subject} ${cleanTopic} tutorial for beginners${langSuffix}`)}`;
        const refreshedResources = [
          ...s.recommended_resources.filter((r) => r.type !== 'youtube_search'),
          { type: 'youtube_search', label: `Search YouTube: ${s.subject} ${cleanTopic}`, url: ytUrl },
        ];

        const { data: topicRow } = await supabase
          .from('topics')
          .insert({
            user_id: user.id,
            goal_id: goalData.id,
            title: cleanTopic,
            order_index: i + 1,
            status: 'not_started',
          })
          .select('id')
          .single();

        const { data: sessionRow } = await supabase
          .from('study_sessions')
          .insert({
            user_id: user.id,
            schedule_id: scheduleData.id,
            goal_id: goalData.id,
            topic_id: topicRow?.id || null,
            session_date: s.session_date,
            start_time: s.start_time,
            end_time: s.end_time,
            subject: s.subject,
            topic: cleanTopic,
            learning_objectives: s.learning_objectives.filter((o) => o.trim()),
            recommended_resources: refreshedResources,
            break_minutes: s.break_minutes,
            quiz_available: true,
            status: 'pending',
          })
          .select('id')
          .single();

        if (enableReminders && sessionRow) {
          const scheduledIso = new Date(`${s.session_date}T${s.start_time}:00`).toISOString();
          await supabase.from('notifications').insert({
            user_id: user.id,
            session_id: sessionRow.id,
            notification_type: 'session_reminder',
            title: `Study Reminder: ${s.subject}`,
            body: `Hey! Your ${s.topic} session is ready. Let's learn something new today!`,
            action_url: '/timetable',
            scheduled_for: scheduledIso,
          });
        }
      }

      // Also save roadmap into Learning Library
      await supabase.from('saved_resources').insert({
        user_id: user.id,
        resource_type: 'roadmap',
        title: `${goalTitle.trim()} (${durationDays} days)`,
        subject: subject.trim(),
        topic: goalTitle.trim(),
        language: profile?.preferred_language || 'English',
        content: draftSessions.map((d) => `Day ${d.dayNumber} (${d.session_date}): ${d.topic}`).join('\n'),
      });

      navigate('/timetable');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save timetable.');
    } finally {
      setSaving(false);
    }
  };

  const toggleGoalStatus = async (goal: LearningGoal) => {
    if (!supabase) return;
    const nextStatus = goal.status === 'paused' ? 'active' : 'paused';
    await supabase.from('learning_goals').update({ status: nextStatus }).eq('id', goal.id);
    await loadGoals();
  };

  const extendGoal = async (goal: LearningGoal) => {
    if (!supabase) return;
    const end = new Date(`${goal.target_end_date}T00:00:00`);
    end.setDate(end.getDate() + 3);
    await supabase
      .from('learning_goals')
      .update({
        duration_days: goal.duration_days + 3,
        target_end_date: end.toISOString().slice(0, 10),
      })
      .eq('id', goal.id);
    await loadGoals();
  };

  return (
    <AppShell
      title="AI Study Planner"
      subtitle="Describe your learning goal and preferred hours — we'll build a realistic roadmap with breaks."
    >
      <div className="space-y-6">
        {aiMissingMsg && <AISetupNotice message={aiMissingMsg} />}
        {errorMsg && (
          <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-sm text-rose-800 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-200">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}

        <div className="grid gap-6 lg:grid-cols-5">
          {/* Planner Form */}
          <form
            onSubmit={handleGenerate}
            className="lg:col-span-2 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-4 h-fit"
          >
            <h2 className="font-display text-base font-bold flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-indigo-600" />
              Goal &amp; Availability
            </h2>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
                What do you want to learn?
              </label>
              <input
                type="text"
                required
                value={goalTitle}
                onChange={(e) => setGoalTitle(e.target.value)}
                placeholder='e.g., "Learn Python programming in 10 days"'
                className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">Subject</label>
                <input
                  type="text"
                  required
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="e.g., Python"
                  className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">Duration (days)</label>
                <input
                  type="number"
                  min={1}
                  max={90}
                  value={durationDays}
                  onChange={(e) => setDurationDays(Number(e.target.value))}
                  className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">Start Time</label>
                <input
                  type="time"
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">Finish Time</label>
                <input
                  type="time"
                  value={endTime}
                  onChange={(e) => setEndTime(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
                  Minutes / Day
                </label>
                <input
                  type="number"
                  min={20}
                  max={480}
                  step={10}
                  value={dailyMinutes}
                  onChange={(e) => setDailyMinutes(Number(e.target.value))}
                  className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">Start Date</label>
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
                />
              </div>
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

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                Available Days
              </label>
              <div className="flex flex-wrap gap-1.5">
                {WEEKDAYS.map((day) => {
                  const active = availableDays.includes(day);
                  return (
                    <button
                      key={day}
                      type="button"
                      onClick={() => toggleDay(day)}
                      className={`rounded-lg px-2.5 py-1 text-xs font-semibold border transition-colors ${
                        active
                          ? 'border-indigo-600 bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300'
                          : 'border-slate-200 dark:border-slate-700 text-slate-500'
                      }`}
                    >
                      {day}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
                Your Syllabus Topics (optional)
              </label>
              <textarea
                rows={3}
                value={syllabusTopics}
                onChange={(e) => setSyllabusTopics(e.target.value)}
                placeholder="Paste your exact syllabus chapters/topics (one per line or comma-separated) so the AI sticks strictly to your syllabus..."
                className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs leading-relaxed"
              />
            </div>

            <div className="space-y-2 pt-1">
              <label className="flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300">
                <input
                  type="checkbox"
                  checked={includeBreaks}
                  onChange={(e) => setIncludeBreaks(e.target.checked)}
                  className="rounded border-slate-300 text-indigo-600"
                />
                Include short breaks inside study sessions
              </label>
              <label className="flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300">
                <input
                  type="checkbox"
                  checked={enableReminders}
                  onChange={(e) => setEnableReminders(e.target.checked)}
                  className="rounded border-slate-300 text-indigo-600"
                />
                Schedule reminders for every session
              </label>
            </div>

            <button
              type="submit"
              disabled={generating}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
            >
              {generating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
              {generating ? 'Designing Realistic Roadmap...' : 'Generate AI Timetable'}
            </button>
          </form>

          {/* Draft Preview & Active Goals */}
          <div className="lg:col-span-3 space-y-6">
            {draftSessions.length > 0 ? (
              <div className="rounded-2xl border border-indigo-200 dark:border-indigo-900 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h2 className="font-display text-base font-bold">Generated Roadmap Preview</h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {rationale} Edit any topic, adjust objectives/dates, or remove off-syllabus days before saving.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleSavePlan}
                    disabled={saving}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-60 shrink-0"
                  >
                    {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
                    Approve &amp; Save Timetable
                  </button>
                </div>

                <div className="space-y-2.5 max-h-[540px] overflow-y-auto pr-1">
                  {draftSessions.map((d, idx) => {
                    const isExpanded = expandedDayIdx === idx;
                    return (
                      <div
                        key={`${d.dayNumber}-${idx}`}
                        className="sv-tile-hover rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-3.5 space-y-2"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-xs font-bold text-indigo-600 dark:text-indigo-400">
                            Day {d.dayNumber} • {d.session_date} ({d.start_time} – {d.end_time})
                          </span>
                          <div className="flex items-center gap-2">
                            {d.break_minutes > 0 && (
                              <span className="inline-flex items-center gap-1 text-[11px] text-slate-500">
                                <Clock className="h-3 w-3" /> {d.break_minutes}m break
                              </span>
                            )}
                            <button
                              type="button"
                              onClick={() => setExpandedDayIdx(isExpanded ? null : idx)}
                              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1 text-[11px] font-medium text-slate-600 dark:text-slate-300 hover:text-indigo-600"
                            >
                              <Edit3 className="h-3 w-3" />
                              {isExpanded ? 'Done' : 'Edit Details'}
                            </button>
                            {draftSessions.length > 1 && (
                              <button
                                type="button"
                                onClick={() => removeDraftSession(idx)}
                                className="inline-flex items-center rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-1 text-slate-400 hover:text-rose-600"
                                title="Remove this topic day"
                                aria-label={`Remove Day ${d.dayNumber}`}
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </div>
                        </div>

                        <div>
                          <label className="sr-only" htmlFor={`draft-topic-${idx}`}>
                            Day {d.dayNumber} Topic
                          </label>
                          <input
                            id={`draft-topic-${idx}`}
                            type="text"
                            value={d.topic}
                            onChange={(e) => updateDraftSession(idx, { topic: e.target.value })}
                            placeholder="Enter syllabus topic..."
                            className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5 text-sm font-semibold text-slate-900 dark:text-white focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                          />
                        </div>

                        {isExpanded ? (
                          <div className="space-y-2.5 pt-1 border-t border-slate-200/70 dark:border-slate-700/70">
                            <div className="grid grid-cols-3 gap-2">
                              <div>
                                <label className="block text-[11px] font-medium text-slate-500">Date</label>
                                <input
                                  type="date"
                                  value={d.session_date}
                                  onChange={(e) => updateDraftSession(idx, { session_date: e.target.value })}
                                  className="mt-0.5 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2 py-1 text-xs"
                                />
                              </div>
                              <div>
                                <label className="block text-[11px] font-medium text-slate-500">Start</label>
                                <input
                                  type="time"
                                  value={d.start_time}
                                  onChange={(e) => updateDraftSession(idx, { start_time: e.target.value })}
                                  className="mt-0.5 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2 py-1 text-xs"
                                />
                              </div>
                              <div>
                                <label className="block text-[11px] font-medium text-slate-500">End</label>
                                <input
                                  type="time"
                                  value={d.end_time}
                                  onChange={(e) => updateDraftSession(idx, { end_time: e.target.value })}
                                  className="mt-0.5 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2 py-1 text-xs"
                                />
                              </div>
                            </div>
                            <div>
                              <label className="block text-[11px] font-medium text-slate-500">
                                Learning Objectives (one per line)
                              </label>
                              <textarea
                                rows={3}
                                value={d.learning_objectives.join('\n')}
                                onChange={(e) =>
                                  updateDraftSession(idx, {
                                    learning_objectives: e.target.value.split('\n'),
                                  })
                                }
                                className="mt-0.5 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5 text-xs"
                              />
                            </div>
                          </div>
                        ) : (
                          <ul className="list-disc list-inside text-xs text-slate-600 dark:text-slate-300 space-y-0.5">
                            {d.learning_objectives.filter(Boolean).map((obj, oIdx) => (
                              <li key={oIdx}>{obj}</li>
                            ))}
                          </ul>
                        )}
                      </div>
                    );
                  })}
                </div>

                <button
                  type="button"
                  onClick={addCustomDraftDay}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-dashed border-indigo-300 dark:border-indigo-700 px-3.5 py-2 text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50/60 dark:hover:bg-indigo-950/30"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add Custom Topic Day
                </button>
              </div>
            ) : (
              <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 bg-white/60 dark:bg-slate-900/50 p-8 text-center space-y-2">
                <CalendarPlus className="h-8 w-8 text-indigo-500 mx-auto" />
                <h3 className="font-display text-base font-bold">Your AI roadmap will appear here</h3>
                <p className="text-sm text-slate-500 max-w-md mx-auto">
                  Fill in your goal, daily minutes, and preferred time window on the left. You can review and approve every
                  session before adding it to your timetable.
                </p>
              </div>
            )}

            {/* Existing Goals Management */}
            <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
              <h2 className="font-display text-base font-bold mb-3">Your Learning Goals</h2>
              {existingGoals.length === 0 ? (
                <p className="text-sm text-slate-500">No learning goals saved yet.</p>
              ) : (
                <div className="space-y-3">
                  {existingGoals.map((goal) => (
                    <div
                      key={goal.id}
                      className="sv-tile-hover flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-slate-100 dark:border-slate-800 p-3.5"
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-sm">{goal.title}</span>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                              goal.status === 'active'
                                ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'
                                : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                            }`}
                          >
                            {goal.status}
                          </span>
                        </div>
                        <p className="text-xs text-slate-500 mt-0.5">
                          {goal.subject_name} • {goal.duration_days} days • {goal.daily_minutes} min/day (ends{' '}
                          {goal.target_end_date})
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => void toggleGoalStatus(goal)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800"
                        >
                          {goal.status === 'paused' ? (
                            <>
                              <PlayCircle className="h-3.5 w-3.5 text-emerald-600" /> Resume
                            </>
                          ) : (
                            <>
                              <PauseCircle className="h-3.5 w-3.5 text-amber-600" /> Pause
                            </>
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => void extendGoal(goal)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800"
                        >
                          <Plus className="h-3.5 w-3.5" /> +3 Days
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
