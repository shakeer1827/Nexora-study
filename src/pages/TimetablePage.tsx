import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CalendarDays,
  CheckCircle2,
  Clock,
  Edit3,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import { AppShell } from '../components/AppShell';
import { useAuth } from '../contexts/AuthContext';
import { supabase } from '../lib/supabase';
import { formatTime12h } from '../lib/motivation';
import type { StudySession } from '../types/studyverse';

type ViewMode = 'daily' | 'weekly' | 'monthly';

export function TimetablePage() {
  const { user } = useAuth();
  const [sessions, setSessions] = useState<StudySession[]>([]);
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState<ViewMode>('weekly');
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().slice(0, 10));
  const [editing, setEditing] = useState<StudySession | null>(null);
  const [rescheduleSuggestion, setRescheduleSuggestion] = useState<StudySession | null>(null);
  const [statusBanner, setStatusBanner] = useState<string | null>(null);

  const loadSessions = async () => {
    if (!supabase || !user) return;
    setLoading(true);
    const { data } = await supabase
      .from('study_sessions')
      .select('*')
      .eq('user_id', user.id)
      .order('session_date', { ascending: true })
      .order('start_time', { ascending: true });
    setSessions((data || []) as StudySession[]);
    setLoading(false);
  };

  useEffect(() => {
    void loadSessions();
  }, [user]);

  const filteredSessions = useMemo(() => {
    const base = new Date(`${selectedDate}T00:00:00`);
    if (viewMode === 'daily') {
      return sessions.filter((s) => s.session_date === selectedDate);
    }
    if (viewMode === 'weekly') {
      const end = new Date(base);
      end.setDate(end.getDate() + 6);
      const endIso = end.toISOString().slice(0, 10);
      return sessions.filter((s) => s.session_date >= selectedDate && s.session_date <= endIso);
    }
    const monthPrefix = selectedDate.slice(0, 7);
    return sessions.filter((s) => s.session_date.startsWith(monthPrefix));
  }, [sessions, viewMode, selectedDate]);

  const markCompleted = async (session: StudySession) => {
    if (!supabase || !user) return;
    const nowIso = new Date().toISOString();
    await supabase
      .from('study_sessions')
      .update({ status: 'completed', completed_at: nowIso })
      .eq('id', session.id);

    // Log progress record & update streak
    const [sh, sm] = session.start_time.split(':').map(Number);
    const [eh, em] = session.end_time.split(':').map(Number);
    const minutes = Math.max(15, (eh * 60 + em) - (sh * 60 + sm));

    await supabase.from('progress_records').insert({
      user_id: user.id,
      record_date: session.session_date,
      subject: session.subject,
      topic: session.topic,
      study_minutes: minutes,
      sessions_completed: 1,
    });

    const today = new Date().toISOString().slice(0, 10);
    const { data: streak } = await supabase
      .from('learning_streaks')
      .select('*')
      .eq('user_id', user.id)
      .maybeSingle();

    if (streak) {
      const lastDate = streak.last_study_date as string | null;
      const yesterday = new Date();
      yesterday.setDate(yesterday.getDate() - 1);
      const yIso = yesterday.toISOString().slice(0, 10);

      let nextStreak = streak.current_streak || 0;
      if (lastDate !== today) {
        nextStreak = lastDate === yIso ? nextStreak + 1 : 1;
      }

      await supabase
        .from('learning_streaks')
        .update({
          current_streak: nextStreak,
          longest_streak: Math.max(streak.longest_streak || 0, nextStreak),
          last_study_date: today,
          total_study_minutes: (streak.total_study_minutes || 0) + minutes,
        })
        .eq('user_id', user.id);
    }

    setStatusBanner(`Great job! "${session.topic}" marked completed. Ready for a quick quiz whenever you like.`);
    await loadSessions();
  };

  const handleMissedSession = async (session: StudySession) => {
    if (!supabase) return;
    await supabase.from('study_sessions').update({ status: 'missed' }).eq('id', session.id);
    setRescheduleSuggestion(session);
    await loadSessions();
  };

  const applySuggestedReschedule = async (session: StudySession) => {
    if (!supabase) return;
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    const nextDate = tomorrow.toISOString().slice(0, 10);

    await supabase
      .from('study_sessions')
      .update({ session_date: nextDate, status: 'rescheduled' })
      .eq('id', session.id);
    setRescheduleSuggestion(null);
    setStatusBanner(`No worries! Moved "${session.topic}" calmly to ${nextDate}.`);
    await loadSessions();
  };

  const handleSaveEdit = async () => {
    if (!supabase || !editing) return;
    await supabase
      .from('study_sessions')
      .update({
        topic: editing.topic,
        session_date: editing.session_date,
        start_time: editing.start_time,
        end_time: editing.end_time,
      })
      .eq('id', editing.id);
    setEditing(null);
    setStatusBanner('Study session updated.');
    await loadSessions();
  };

  const handleDelete = async (id: string) => {
    if (!supabase) return;
    await supabase.from('study_sessions').delete().eq('id', id);
    await loadSessions();
  };

  return (
    <AppShell
      title="My Timetable"
      subtitle="View daily, weekly, or monthly sessions. Edit, reschedule, or mark completed anytime."
      actions={
        <Link
          to="/planner"
          className="rounded-xl bg-indigo-600 px-3.5 py-2 text-xs sm:text-sm font-semibold text-white hover:bg-indigo-700"
        >
          + Generate Plan
        </Link>
      }
    >
      <div className="space-y-5">
        {statusBanner && (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 dark:border-emerald-900 dark:bg-emerald-950/40 px-4 py-3 text-sm text-emerald-800 dark:text-emerald-200">
            {statusBanner}
          </div>
        )}

        {rescheduleSuggestion && (
          <div className="rounded-2xl border border-amber-200 bg-amber-50 dark:border-amber-900 dark:bg-amber-950/40 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="text-sm text-amber-900 dark:text-amber-100">
              <p className="font-semibold">Missed session? No problem at all.</p>
              <p className="text-xs mt-0.5">
                Instead of falling behind, would you like to gently move &ldquo;{rescheduleSuggestion.topic}&rdquo; to tomorrow at{' '}
                {formatTime12h(rescheduleSuggestion.start_time)}?
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => void applySuggestedReschedule(rescheduleSuggestion)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Approve Revised Date
              </button>
              <button
                type="button"
                onClick={() => setRescheduleSuggestion(null)}
                className="rounded-xl border border-amber-300 px-3 py-2 text-xs font-medium"
              >
                Dismiss
              </button>
            </div>
          </div>
        )}

        {/* Controls */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="flex items-center gap-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 p-1">
            {(['daily', 'weekly', 'monthly'] as ViewMode[]).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setViewMode(mode)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold capitalize transition-colors ${
                  viewMode === mode
                    ? 'bg-white dark:bg-slate-900 text-indigo-600 shadow-2xs'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                {mode}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <CalendarDays className="h-4 w-4 text-slate-400" />
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5 text-xs font-medium"
            />
          </div>
        </div>

        {/* Sessions List */}
        {loading ? (
          <p className="text-sm text-slate-500 py-8 text-center">Loading timetable...</p>
        ) : filteredSessions.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-10 text-center space-y-2">
            <p className="font-semibold text-slate-700 dark:text-slate-200">No study sessions in this range.</p>
            <Link to="/planner" className="text-sm font-semibold text-indigo-600 hover:underline">
              Create a new AI study plan →
            </Link>
          </div>
        ) : (
          <div className="space-y-3">
            {filteredSessions.map((s) => (
              <div
                key={s.id}
                className="sv-card-hover rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-semibold text-indigo-600 dark:text-indigo-400">
                      {s.session_date} • {formatTime12h(s.start_time)} – {formatTime12h(s.end_time)}
                    </span>
                    <span className="rounded-full bg-slate-100 dark:bg-slate-800 px-2.5 py-0.5 font-medium text-slate-700 dark:text-slate-300">
                      {s.subject}
                    </span>
                    {s.break_minutes > 0 && (
                      <span className="inline-flex items-center gap-1 text-slate-500">
                        <Clock className="h-3 w-3" /> {s.break_minutes}m break
                      </span>
                    )}
                    <span
                      className={`rounded-full px-2.5 py-0.5 font-semibold capitalize ${
                        s.status === 'completed'
                          ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'
                          : s.status === 'missed'
                            ? 'bg-amber-50 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300'
                            : 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-300'
                      }`}
                    >
                      {s.status}
                    </span>
                  </div>
                  <h3 className="font-display text-base font-bold">{s.topic}</h3>
                  {s.learning_objectives?.length > 0 && (
                    <p className="text-xs text-slate-500">
                      Objectives: {s.learning_objectives.join(' • ')}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {s.status !== 'completed' && (
                    <button
                      type="button"
                      onClick={() => void markCompleted(s)}
                      className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" /> Complete
                    </button>
                  )}
                  {s.status === 'pending' && (
                    <button
                      type="button"
                      onClick={() => void handleMissedSession(s)}
                      className="rounded-xl border border-amber-300 px-3 py-1.5 text-xs font-medium text-amber-800 dark:text-amber-200 hover:bg-amber-50 dark:hover:bg-amber-950/30"
                    >
                      Missed / Reschedule
                    </button>
                  )}
                  <Link
                    to={`/quizzes?topic=${encodeURIComponent(s.topic)}&subject=${encodeURIComponent(s.subject)}&sessionId=${s.id}`}
                    className="rounded-xl border border-indigo-200 bg-indigo-50 dark:bg-indigo-950/50 dark:border-indigo-800 px-3 py-1.5 text-xs font-semibold text-indigo-700 dark:text-indigo-300"
                  >
                    Quiz
                  </Link>
                  <button
                    type="button"
                    onClick={() => setEditing(s)}
                    className="rounded-xl border border-slate-200 dark:border-slate-700 p-1.5 text-slate-500 hover:text-indigo-600"
                    aria-label="Edit session"
                  >
                    <Edit3 className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDelete(s.id)}
                    className="rounded-xl border border-slate-200 dark:border-slate-700 p-1.5 text-slate-500 hover:text-rose-600"
                    aria-label="Delete session"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Edit Modal */}
        {editing && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
            <div className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-4">
              <h3 className="font-display text-lg font-bold">Edit Study Session</h3>
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">Topic</label>
                <input
                  type="text"
                  value={editing.topic}
                  onChange={(e) => setEditing({ ...editing, topic: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">Date</label>
                <input
                  type="date"
                  value={editing.session_date}
                  onChange={(e) => setEditing({ ...editing, session_date: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">Start</label>
                  <input
                    type="time"
                    value={editing.start_time}
                    onChange={(e) => setEditing({ ...editing, start_time: e.target.value })}
                    className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">End</label>
                  <input
                    type="time"
                    value={editing.end_time}
                    onChange={(e) => setEditing({ ...editing, end_time: e.target.value })}
                    className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditing(null)}
                  className="rounded-xl border border-slate-200 dark:border-slate-700 px-4 py-2 text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => void handleSaveEdit()}
                  className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
                >
                  Save Changes
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </AppShell>
  );
}
