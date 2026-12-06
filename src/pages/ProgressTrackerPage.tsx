import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CheckCircle2,
  Loader2,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AppShell } from '../components/AppShell';
import { AISetupNotice } from '../components/SetupBanner';
import { useAuth } from '../contexts/AuthContext';
import { ApiClientError, apiRequest } from '../lib/api';
import { supabase } from '../lib/supabase';
import type { LearningGoal, LearningStreak, QuizAttempt, StudySession, TopicItem } from '../types/studyverse';

interface CoachRecommendation {
  summary: string;
  actionSteps: string[];
  suggestedScheduleAdjustment?: {
    needed: boolean;
    reason: string;
    proposedAction: string;
  };
}

export function ProgressTrackerPage() {
  const { user, profile } = useAuth();
  const [loading, setLoading] = useState(true);
  const [sessions, setSessions] = useState<StudySession[]>([]);
  const [goals, setGoals] = useState<LearningGoal[]>([]);
  const [topics, setTopics] = useState<TopicItem[]>([]);
  const [quizzes, setQuizzes] = useState<QuizAttempt[]>([]);
  const [streak, setStreak] = useState<LearningStreak | null>(null);
  const [reportWindow, setReportWindow] = useState<'weekly' | 'monthly'>('weekly');

  const [coachLoading, setCoachLoading] = useState(false);
  const [coach, setCoach] = useState<CoachRecommendation | null>(null);
  const [aiMissingMsg, setAiMissingMsg] = useState<string | null>(null);
  const [adjustmentApproved, setAdjustmentApproved] = useState(false);

  useEffect(() => {
    if (!supabase || !user) return;
    let active = true;
    const load = async () => {
      const client = supabase;
      if (!client || !user) return;
      setLoading(true);
      const [sRes, gRes, tRes, qRes, stRes] = await Promise.all([
        client.from('study_sessions').select('*').eq('user_id', user.id),
        client.from('learning_goals').select('*').eq('user_id', user.id),
        client.from('topics').select('*').eq('user_id', user.id).order('order_index'),
        client
          .from('quiz_attempts')
          .select('*')
          .eq('user_id', user.id)
          .eq('status', 'submitted')
          .order('created_at', { ascending: false }),
        client.from('learning_streaks').select('*').eq('user_id', user.id).maybeSingle(),
      ]);
      if (!active) return;
      setSessions((sRes.data || []) as StudySession[]);
      setGoals((gRes.data || []) as LearningGoal[]);
      setTopics((tRes.data || []) as TopicItem[]);
      setQuizzes((qRes.data || []) as QuizAttempt[]);
      setStreak((stRes.data as LearningStreak | null) || null);
      setLoading(false);
    };
    void load();
    return () => {
      active = false;
    };
  }, [user]);

  const completedSessions = sessions.filter((s) => s.status === 'completed');
  const pendingSessions = sessions.filter((s) => s.status === 'pending' || s.status === 'rescheduled');
  const missedCount = sessions.filter((s) => s.status === 'missed').length;

  const avgQuizPct =
    quizzes.length > 0
      ? Math.round(quizzes.reduce((acc, q) => acc + Number(q.score_percentage), 0) / quizzes.length)
      : 0;

  // Topic-wise quiz performance
  const topicPerfMap = new Map<string, { total: number; count: number }>();
  for (const q of quizzes) {
    const cur = topicPerfMap.get(q.topic) || { total: 0, count: 0 };
    cur.total += Number(q.score_percentage);
    cur.count += 1;
    topicPerfMap.set(q.topic, cur);
  }
  const topicChart = Array.from(topicPerfMap.entries()).map(([topic, stat]) => ({
    topic: topic.slice(0, 16),
    avgScore: Math.round(stat.total / stat.count),
  }));

  const weakTopics = topicChart.filter((t) => t.avgScore < 65).map((t) => t.topic);
  const strongTopics = topicChart.filter((t) => t.avgScore >= 75).map((t) => t.topic);

  const windowDays = reportWindow === 'weekly' ? 7 : 30;
  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() - windowDays);
  const cutoffIso = cutoff.toISOString().slice(0, 10);
  const windowCompleted = completedSessions.filter((s) => s.session_date >= cutoffIso).length;
  const windowQuizzes = quizzes.filter((q) => q.created_at.slice(0, 10) >= cutoffIso);

  const generateCoachInsights = async () => {
    setCoachLoading(true);
    setAiMissingMsg(null);
    try {
      const res = await apiRequest<CoachRecommendation>('/api/ai/recommendations', {
        method: 'POST',
        body: {
          weakTopics,
          strongTopics,
          missedCount,
          averageScore: avgQuizPct,
          preferredLanguage: profile?.preferred_language || 'English',
        },
      });
      setCoach(res);
    } catch (err) {
      if (err instanceof ApiClientError && err.code === 'AI_NOT_CONFIGURED') {
        setAiMissingMsg(err.message);
      }
    } finally {
      setCoachLoading(false);
    }
  };

  const approveRevisionSession = async () => {
    if (!supabase || !user) return;
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    const topicToRevise = weakTopics[0] || 'Core Concept Revision';

    await supabase.from('study_sessions').insert({
      user_id: user.id,
      session_date: tomorrow.toISOString().slice(0, 10),
      start_time: '18:00',
      end_time: '18:30',
      subject: profile?.target_subjects?.[0] || 'Revision',
      topic: `Gentle Revision: ${topicToRevise}`,
      learning_objectives: ['Review basic explanation', 'Solve 3 simple examples', 'Take a short practice quiz'],
      break_minutes: 5,
      status: 'pending',
    });
    setAdjustmentApproved(true);
  };

  return (
    <AppShell
      title="Progress Tracker"
      subtitle="See your real study hours, quiz consistency, strong areas, and gentle recommendations."
      actions={
        <button
          type="button"
          onClick={() => void generateCoachInsights()}
          disabled={coachLoading}
          className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs sm:text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
        >
          {coachLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
          Analyze My Progress
        </button>
      }
    >
      {loading ? (
        <p className="text-sm text-slate-500 py-10 text-center">Loading analytics...</p>
      ) : (
        <div className="space-y-6">
          {aiMissingMsg && <AISetupNotice message={aiMissingMsg} />}

          {coach && (
            <div className="rounded-2xl border border-indigo-200 dark:border-indigo-900 bg-indigo-50/60 dark:bg-indigo-950/40 p-5 space-y-3">
              <h2 className="font-display text-base font-bold flex items-center gap-2">
                <TrendingUp className="h-4 w-4 text-indigo-600" />
                Personalized AI Mentor Recommendations
              </h2>
              <p className="text-sm text-slate-700 dark:text-slate-200">{coach.summary}</p>
              <ol className="list-decimal list-inside text-sm space-y-1 text-slate-700 dark:text-slate-300">
                {coach.actionSteps?.map((step, idx) => (
                  <li key={idx}>{step}</li>
                ))}
              </ol>
              {coach.suggestedScheduleAdjustment?.needed && (
                <div className="rounded-xl bg-white dark:bg-slate-900 border border-indigo-200 dark:border-indigo-800 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="text-xs">
                    <p className="font-semibold text-slate-900 dark:text-white">
                      Suggested Timetable Adjustment (Requires Your Approval)
                    </p>
                    <p className="text-slate-600 dark:text-slate-300 mt-0.5">
                      {coach.suggestedScheduleAdjustment.proposedAction} —{' '}
                      {coach.suggestedScheduleAdjustment.reason}
                    </p>
                  </div>
                  {adjustmentApproved ? (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600">
                      <CheckCircle2 className="h-4 w-4" /> Added to Timetable
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => void approveRevisionSession()}
                      className="shrink-0 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
                    >
                      Approve &amp; Add Session
                    </button>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Summary Metrics */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="sv-kpi-hover group cursor-default rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
              <p className="text-xs text-slate-500">Total Study Hours</p>
              <p className="mt-1 font-display text-2xl font-bold transition-transform duration-200 origin-left group-hover:scale-105">
                {Math.round(((streak?.total_study_minutes || 0) / 60) * 10) / 10} hrs
              </p>
              <p className="mt-1 text-xs text-slate-500">Streak: {streak?.current_streak || 0} days</p>
            </div>
            <div className="sv-kpi-hover group cursor-default rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
              <p className="text-xs text-slate-500">Sessions Completed / Pending</p>
              <p className="mt-1 font-display text-2xl font-bold transition-transform duration-200 origin-left group-hover:scale-105">
                {completedSessions.length} / {pendingSessions.length}
              </p>
              <p className="mt-1 text-xs text-slate-500">Goals: {goals.filter((g) => g.status === 'active').length} active</p>
            </div>
            <div className="sv-kpi-hover group cursor-default rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
              <p className="text-xs text-slate-500">Average Quiz Score</p>
              <p className="mt-1 font-display text-2xl font-bold transition-transform duration-200 origin-left group-hover:scale-105">{avgQuizPct}%</p>
              <p className="mt-1 text-xs text-slate-500">Across {quizzes.length} submitted quiz(zes)</p>
            </div>
            <div className="sv-kpi-hover group cursor-default rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
              <div className="flex items-center justify-between">
                <p className="text-xs text-slate-500">{reportWindow === 'weekly' ? '7-Day' : '30-Day'} Report</p>
                <select
                  value={reportWindow}
                  onChange={(e) => setReportWindow(e.target.value as 'weekly' | 'monthly')}
                  className="rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent text-xs px-1.5 py-0.5"
                >
                  <option value="weekly">Weekly</option>
                  <option value="monthly">Monthly</option>
                </select>
              </div>
              <p className="mt-1 font-display text-2xl font-bold">{windowCompleted} sessions</p>
              <p className="mt-1 text-xs text-slate-500">{windowQuizzes.length} quizzes taken</p>
            </div>
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            {/* Topic Performance Chart */}
            <div className="sv-card-hover rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
              <h2 className="font-display text-base font-bold mb-4">Topic-Wise Quiz Performance</h2>
              {topicChart.length === 0 ? (
                <p className="text-sm text-slate-500 py-10 text-center">
                  Complete quizzes in the Quiz Centre to see your topic-by-topic mastery chart.
                </p>
              ) : (
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={topicChart}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis dataKey="topic" tick={{ fontSize: 11 }} />
                      <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} />
                      <Tooltip />
                      <Bar dataKey="avgScore" fill="#4f46e5" radius={[8, 8, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>

            {/* Topic Status & Strong/Weak Breakdown */}
            <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
              <h2 className="font-display text-base font-bold">Topic Roadmap &amp; Focus Areas</h2>
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/30 p-3">
                  <p className="font-semibold text-emerald-800 dark:text-emerald-300">Strong Topics</p>
                  <p className="mt-1 text-slate-600 dark:text-slate-300">
                    {strongTopics.length > 0 ? strongTopics.join(', ') : 'Keep practicing to build strong topics'}
                  </p>
                </div>
                <div className="rounded-xl bg-amber-50 dark:bg-amber-950/30 p-3">
                  <p className="font-semibold text-amber-800 dark:text-amber-300">Needs Gentle Revision</p>
                  <p className="mt-1 text-slate-600 dark:text-slate-300">
                    {weakTopics.length > 0 ? weakTopics.join(', ') : 'No weak topics flagged'}
                  </p>
                </div>
              </div>

              <div className="space-y-2 max-h-48 overflow-y-auto">
                {topics.length === 0 ? (
                  <p className="text-xs text-slate-500">
                    Create a study plan in <Link to="/planner" className="text-indigo-600 underline">AI Study Planner</Link> to track topic-by-topic progress.
                  </p>
                ) : (
                  topics.map((t) => (
                    <div
                      key={t.id}
                      className="sv-tile-hover flex items-center justify-between rounded-xl border border-slate-100 dark:border-slate-800 px-3 py-2 text-xs"
                    >
                      <span className="font-medium">{t.title}</span>
                      <span className="capitalize text-slate-500">{t.status.replace('_', ' ')}</span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}
