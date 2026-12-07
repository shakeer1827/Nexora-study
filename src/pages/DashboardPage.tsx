import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Bell,
  BookOpenCheck,
  CalendarDays,
  CheckCircle2,
  Flame,
  GraduationCap,
  HeartHandshake,
  HelpCircle,
  Loader2,
  Sparkles,
  Target,
  TrendingUp,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AppShell } from '../components/AppShell';
import { useAuth } from '../contexts/AuthContext';
import { supabase } from '../lib/supabase';
import { formatTime12h, getMotivationalMessage } from '../lib/motivation';
import type {
  LearningGoal,
  LearningStreak,
  NotificationItem,
  QuizAttempt,
  StudySession,
} from '../types/studyverse';

export function DashboardPage() {
  const { user, profile } = useAuth();
  const [loading, setLoading] = useState(true);
  const [goals, setGoals] = useState<LearningGoal[]>([]);
  const [sessions, setSessions] = useState<StudySession[]>([]);
  const [quizzes, setQuizzes] = useState<QuizAttempt[]>([]);
  const [streak, setStreak] = useState<LearningStreak | null>(null);
  const [reminders, setReminders] = useState<NotificationItem[]>([]);

  useEffect(() => {
    if (!supabase || !user) return;
    let active = true;

    const loadDashboard = async () => {
      const client = supabase;
      if (!client || !user) return;
      setLoading(true);
      const [goalsRes, sessRes, quizRes, streakRes, notifRes] = await Promise.all([
        client.from('learning_goals').select('*').eq('user_id', user.id).order('created_at', { ascending: false }),
        client
          .from('study_sessions')
          .select('*')
          .eq('user_id', user.id)
          .order('session_date', { ascending: true })
          .order('start_time', { ascending: true }),
        client
          .from('quiz_attempts')
          .select('*')
          .eq('user_id', user.id)
          .eq('status', 'submitted')
          .order('created_at', { ascending: false })
          .limit(10),
        client.from('learning_streaks').select('*').eq('user_id', user.id).maybeSingle(),
        client
          .from('notifications')
          .select('*')
          .eq('user_id', user.id)
          .eq('is_read', false)
          .order('scheduled_for', { ascending: true })
          .limit(4),
      ]);

      if (!active) return;
      setGoals((goalsRes.data || []) as LearningGoal[]);
      setSessions((sessRes.data || []) as StudySession[]);
      setQuizzes((quizRes.data || []) as QuizAttempt[]);
      setStreak((streakRes.data as LearningStreak | null) || null);
      setReminders((notifRes.data || []) as NotificationItem[]);
      setLoading(false);
    };

    void loadDashboard();
    return () => {
      active = false;
    };
  }, [user]);

  const todayIso = new Date().toISOString().slice(0, 10);
  const todaySessions = sessions.filter((s) => s.session_date === todayIso);
  const nextSession = sessions.find(
    (s) => s.status !== 'completed' && s.session_date >= todayIso
  );
  const completedSessions = sessions.filter((s) => s.status === 'completed');
  const completedToday = todaySessions.filter((s) => s.status === 'completed').length;

  const overallProgress =
    sessions.length > 0 ? Math.round((completedSessions.length / sessions.length) * 100) : 0;

  const activeGoals = goals.filter((g) => g.status === 'active');
  const weakTopics = Array.from(
    new Set(quizzes.filter((q) => Number(q.score_percentage) < 65).map((q) => q.topic))
  ).slice(0, 4);

  const latestQuizPct = quizzes.length > 0 ? Number(quizzes[0].score_percentage) : null;
  const motivationalText = getMotivationalMessage({
    completedToday,
    streakDays: streak?.current_streak || 0,
    latestQuizPct,
    totalCompletedSessions: completedSessions.length,
  });

  const chartData = quizzes
    .slice(0, 6)
    .reverse()
    .map((q, idx) => ({
      name: q.topic.slice(0, 12) || `Quiz ${idx + 1}`,
      score: Number(q.score_percentage),
    }));

  const firstName = profile?.full_name?.split(' ')[0] || 'Learner';

  return (
    <AppShell
      title={`Welcome back, ${firstName}`}
      subtitle="Here is your personalized study snapshot for today."
      actions={
        <Link
          to="/planner"
          className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs sm:text-sm font-semibold text-white hover:bg-indigo-700 transition-colors"
        >
          <Sparkles className="h-4 w-4" />
          New Study Goal
        </Link>
      }
    >
      {loading ? (
        <div className="flex items-center justify-center py-20 text-slate-500">
          <Loader2 className="h-6 w-6 animate-spin text-indigo-600 mr-2" />
          Loading your dashboard...
        </div>
      ) : (
        <div className="space-y-6">
          {/* Gentle Motivation Banner */}
          <div className="sv-card-hover rounded-2xl border border-indigo-200/80 dark:border-indigo-900 bg-gradient-to-r from-indigo-50 via-white to-violet-50 dark:from-indigo-950/50 dark:via-slate-900 dark:to-violet-950/40 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3.5">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-600 text-white">
                <HeartHandshake className="h-5 w-5" />
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                  Daily Mentor Note
                </p>
                <p className="mt-1 text-sm sm:text-base font-medium text-slate-800 dark:text-slate-100">
                  {motivationalText}
                </p>
              </div>
            </div>
            <Link
              to="/teacher"
              className="shrink-0 inline-flex items-center gap-1.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-4 py-2 text-xs font-semibold text-indigo-700 dark:text-indigo-300 hover:bg-indigo-50 dark:hover:bg-slate-700 transition-colors"
            >
              <GraduationCap className="h-4 w-4" />
              Ask AI Teacher
            </Link>
          </div>

          {/* KPI Cards */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="sv-kpi-hover group cursor-default rounded-2xl border border-indigo-200/75 dark:border-indigo-900/50 bg-gradient-to-br from-white via-white to-indigo-50/75 dark:from-slate-900 dark:to-indigo-950/25 p-5">
              <div className="flex items-center justify-between text-slate-600 dark:text-slate-300 text-xs font-medium">
                <span>Overall Progress</span>
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-indigo-100/80 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400">
                  <TrendingUp className="h-4 w-4 transition-transform duration-200 group-hover:scale-115" />
                </span>
              </div>
              <p className="mt-2 font-display text-2xl font-bold text-slate-900 dark:text-white transition-transform duration-200 origin-left group-hover:scale-105">{overallProgress}%</p>
              <div className="mt-2 h-2 w-full rounded-full bg-indigo-100/80 dark:bg-slate-800 overflow-hidden transition-all duration-200 group-hover:h-2.5">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-indigo-600 to-violet-500 transition-all"
                  style={{ width: `${overallProgress}%` }}
                />
              </div>
              <p className="mt-2 text-xs text-slate-500">
                {completedSessions.length} of {sessions.length} sessions completed
              </p>
            </div>

            <div className="sv-kpi-hover group cursor-default rounded-2xl border border-amber-200/75 dark:border-amber-900/50 bg-gradient-to-br from-white via-white to-amber-50/75 dark:from-slate-900 dark:to-amber-950/25 p-5">
              <div className="flex items-center justify-between text-slate-600 dark:text-slate-300 text-xs font-medium">
                <span>Daily Study Streak</span>
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-amber-100/80 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400">
                  <Flame className="h-4 w-4 transition-transform duration-200 group-hover:scale-115" />
                </span>
              </div>
              <p className="mt-2 font-display text-2xl font-bold text-slate-900 dark:text-white transition-transform duration-200 origin-left group-hover:scale-105">
                {streak?.current_streak || 0} {streak?.current_streak === 1 ? 'day' : 'days'}
              </p>
              <p className="mt-2 text-xs text-slate-500">
                Best streak: {streak?.longest_streak || 0} days •{' '}
                {Math.round(((streak?.total_study_minutes || 0) / 60) * 10) / 10} hrs logged
              </p>
            </div>

            <div className="sv-kpi-hover group cursor-default rounded-2xl border border-violet-200/75 dark:border-violet-900/50 bg-gradient-to-br from-white via-white to-violet-50/75 dark:from-slate-900 dark:to-violet-950/25 p-5">
              <div className="flex items-center justify-between text-slate-600 dark:text-slate-300 text-xs font-medium">
                <span>Active Learning Goals</span>
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-violet-100/80 dark:bg-violet-950/60 text-violet-600 dark:text-violet-400">
                  <Target className="h-4 w-4 transition-transform duration-200 group-hover:scale-115" />
                </span>
              </div>
              <p className="mt-2 font-display text-2xl font-bold text-slate-900 dark:text-white transition-transform duration-200 origin-left group-hover:scale-105">{activeGoals.length}</p>
              <p className="mt-2 text-xs text-slate-500">
                {goals.filter((g) => g.status === 'completed').length} completed goal(s)
              </p>
            </div>

            <div className="sv-kpi-hover group cursor-default rounded-2xl border border-emerald-200/75 dark:border-emerald-900/50 bg-gradient-to-br from-white via-white to-emerald-50/75 dark:from-slate-900 dark:to-emerald-950/25 p-5">
              <div className="flex items-center justify-between text-slate-600 dark:text-slate-300 text-xs font-medium">
                <span>Recent Quiz Average</span>
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-100/80 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400">
                  <HelpCircle className="h-4 w-4 transition-transform duration-200 group-hover:scale-115" />
                </span>
              </div>
              <p className="mt-2 font-display text-2xl font-bold text-slate-900 dark:text-white transition-transform duration-200 origin-left group-hover:scale-105">
                {quizzes.length > 0
                  ? `${Math.round(
                      quizzes.reduce((acc, q) => acc + Number(q.score_percentage), 0) / quizzes.length
                    )}%`
                  : 'No quizzes yet'}
              </p>
              <p className="mt-2 text-xs text-slate-500">
                {quizzes.length} attempt(s) recorded
              </p>
            </div>
          </div>

          {/* Main Grid */}
          <div className="grid gap-6 lg:grid-cols-3">
            {/* Today's Schedule & Next Up */}
            <div className="lg:col-span-2 space-y-6">
              <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-2">
                    <CalendarDays className="h-5 w-5 text-indigo-600" />
                    <h2 className="font-display text-base font-bold">Today&apos;s Study Schedule</h2>
                  </div>
                  <Link to="/timetable" className="text-xs font-semibold text-indigo-600 hover:underline">
                    Full Timetable
                  </Link>
                </div>

                {todaySessions.length === 0 ? (
                  <div className="rounded-xl bg-slate-50 dark:bg-slate-800/50 p-5 text-center space-y-2">
                    <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                      No sessions scheduled for today ({todayIso}).
                    </p>
                    {nextSession ? (
                      <p className="text-xs text-slate-500">
                        Next upcoming: <span className="font-semibold">{nextSession.topic}</span> on{' '}
                        {nextSession.session_date} at {formatTime12h(nextSession.start_time)}
                      </p>
                    ) : (
                      <Link
                        to="/planner"
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-600 hover:underline"
                      >
                        Create your first AI timetable <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                    )}
                  </div>
                ) : (
                  <div className="space-y-3">
                    {todaySessions.map((sess) => (
                      <div
                        key={sess.id}
                        className="sv-tile-hover flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-indigo-100/90 dark:border-indigo-900/50 bg-gradient-to-r from-indigo-50/40 to-white dark:from-indigo-950/20 dark:to-slate-800/40 p-4"
                      >
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-semibold text-indigo-600 dark:text-indigo-400">
                              {formatTime12h(sess.start_time)} – {formatTime12h(sess.end_time)}
                            </span>
                            <span className="rounded-full bg-white dark:bg-slate-800 px-2 py-0.5 text-[11px] font-medium text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                              {sess.subject}
                            </span>
                          </div>
                          <p className="mt-1 font-semibold text-sm text-slate-900 dark:text-white">
                            {sess.topic}
                          </p>
                        </div>

                        <div className="flex items-center gap-2">
                          <span
                            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold ${
                              sess.status === 'completed'
                                ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'
                                : 'bg-amber-50 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300'
                            }`}
                          >
                            {sess.status === 'completed' && <CheckCircle2 className="h-3.5 w-3.5" />}
                            {sess.status}
                          </span>
                          <Link
                            to={`/quizzes?topic=${encodeURIComponent(sess.topic)}&subject=${encodeURIComponent(sess.subject)}&sessionId=${sess.id}`}
                            className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700"
                          >
                            Take Quiz
                          </Link>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Quiz Trend Chart */}
              <div className="sv-card-hover rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="font-display text-base font-bold">Recent Quiz Progress</h2>
                  <Link to="/progress" className="text-xs font-semibold text-indigo-600 hover:underline">
                    Detailed Analytics
                  </Link>
                </div>
                {chartData.length === 0 ? (
                  <p className="text-sm text-slate-500 py-8 text-center">
                    Complete a quiz in the Quiz Centre to visualize your score trend over time.
                  </p>
                ) : (
                  <div className="h-52 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={chartData}>
                        <defs>
                          <linearGradient id="scoreFill" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#4f46e5" stopOpacity={0.28} />
                            <stop offset="95%" stopColor="#4f46e5" stopOpacity={0} />
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                        <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                        <YAxis domain={[0, 100]} tick={{ fontSize: 12 }} />
                        <Tooltip />
                        <Area
                          type="monotone"
                          dataKey="score"
                          stroke="#4f46e5"
                          strokeWidth={2}
                          fillOpacity={1}
                          fill="url(#scoreFill)"
                        />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </div>
            </div>

            {/* Right Column: Weak Topics, Reminders, Quick Tools */}
            <div className="space-y-6">
              <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
                <div className="flex items-center gap-2 mb-3">
                  <BookOpenCheck className="h-5 w-5 text-violet-600" />
                  <h2 className="font-display text-base font-bold">Topics to Revisit Gently</h2>
                </div>
                {weakTopics.length === 0 ? (
                  <p className="text-sm text-slate-500">
                    No weak topics flagged yet. Take quizzes after your study sessions to get personalized revision tips.
                  </p>
                ) : (
                  <ul className="space-y-2">
                    {weakTopics.map((topic) => (
                      <li
                        key={topic}
                        className="sv-tile-hover flex items-center justify-between rounded-xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200/60 dark:border-amber-900 px-3 py-2 text-sm"
                      >
                        <span className="font-medium text-slate-800 dark:text-slate-200 truncate">{topic}</span>
                        <Link
                          to={`/teacher?topic=${encodeURIComponent(topic)}`}
                          className="text-xs font-semibold text-indigo-600 hover:underline shrink-0 ml-2"
                        >
                          Revise
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <Bell className="h-5 w-5 text-indigo-600" />
                    <h2 className="font-display text-base font-bold">Upcoming Reminders</h2>
                  </div>
                  <Link to="/notifications" className="text-xs font-semibold text-indigo-600 hover:underline">
                    Manage
                  </Link>
                </div>
                {reminders.length === 0 ? (
                  <p className="text-sm text-slate-500">No unread reminders right now.</p>
                ) : (
                  <ul className="space-y-2.5">
                    {reminders.map((r) => (
                      <li key={r.id} className="rounded-xl bg-slate-50 dark:bg-slate-800/50 p-3 text-xs">
                        <p className="font-semibold text-slate-800 dark:text-slate-100">{r.title}</p>
                        <p className="text-slate-500 mt-0.5">{r.body}</p>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-2.5">
                <h2 className="font-display text-base font-bold">Quick Shortcuts</h2>
                <Link
                  to="/understand"
                  className="sv-tile-hover block rounded-xl border border-sky-200/80 dark:border-sky-900/50 bg-sky-50/60 dark:bg-sky-950/25 px-3.5 py-2.5 text-sm font-medium text-sky-900 dark:text-sky-200 hover:bg-sky-100/70 dark:hover:bg-sky-900/40"
                >
                  Upload &amp; Understand My Answer →
                </Link>
                <Link
                  to="/resources"
                  className="sv-tile-hover block rounded-xl border border-rose-200/70 dark:border-rose-900/50 bg-rose-50/55 dark:bg-rose-950/25 px-3.5 py-2.5 text-sm font-medium text-rose-900 dark:text-rose-200 hover:bg-rose-100/65 dark:hover:bg-rose-900/40"
                >
                  Find YouTube Tutorials →
                </Link>
                <Link
                  to="/library"
                  className="sv-tile-hover block rounded-xl border border-emerald-200/80 dark:border-emerald-900/50 bg-emerald-50/55 dark:bg-emerald-950/25 px-3.5 py-2.5 text-sm font-medium text-emerald-900 dark:text-emerald-200 hover:bg-emerald-100/70 dark:hover:bg-emerald-900/40"
                >
                  Open My Learning Library →
                </Link>
                <Link
                  to="/career"
                  className="sv-tile-hover block rounded-xl border border-indigo-200 dark:border-indigo-800 bg-indigo-50/75 dark:bg-indigo-950/40 px-3.5 py-2.5 text-sm font-semibold text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100/80 dark:hover:bg-indigo-900/50"
                >
                  AI Career Guidance &amp; Education Planner →
                </Link>
              </div>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}
