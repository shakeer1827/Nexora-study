import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  HelpCircle,
  Loader2,
  RefreshCw,
  Sparkles,
  XCircle,
} from 'lucide-react';
import { AppShell } from '../components/AppShell';
import { AISetupNotice } from '../components/SetupBanner';
import { useAuth } from '../contexts/AuthContext';
import { ApiClientError, apiRequest } from '../lib/api';
import { supabase } from '../lib/supabase';
import type { KnowledgeLevel, QuizAttempt, QuizQuestion } from '../types/studyverse';

interface GeneratedQuestion {
  question_index: number;
  question_type: 'mcq' | 'true_false' | 'fill_blank' | 'short_answer' | 'coding';
  topic: string;
  difficulty: KnowledgeLevel;
  prompt: string;
  options: string[];
  correct_answer: string;
  explanation: string;
}

interface GradedResult {
  questionId: string;
  isCorrect: boolean;
  aiFeedback: string;
}

export function QuizCentrePage() {
  const { user, profile } = useAuth();
  const [searchParams] = useSearchParams();

  const [subject, setSubject] = useState(searchParams.get('subject') || profile?.target_subjects?.[0] || 'Python');
  const [topic, setTopic] = useState(searchParams.get('topic') || '');
  const [difficulty, setDifficulty] = useState<KnowledgeLevel>(profile?.knowledge_level || 'Beginner');
  const [questionCount, setQuestionCount] = useState(5);
  const documentId = searchParams.get('documentId');
  const sessionId = searchParams.get('sessionId');

  const [attemptId, setAttemptId] = useState<string | null>(null);
  const [questions, setQuestions] = useState<QuizQuestion[]>([]);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [submittedResults, setSubmittedResults] = useState<{
    correctCount: number;
    totalQuestions: number;
    scorePercentage: number;
    motivation: string;
    results: GradedResult[];
  } | null>(null);

  const [history, setHistory] = useState<QuizAttempt[]>([]);
  const [generating, setGenerating] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [aiMissingMsg, setAiMissingMsg] = useState<string | null>(null);

  const loadHistory = async () => {
    if (!supabase || !user) return;
    const { data } = await supabase
      .from('quiz_attempts')
      .select('*')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .limit(10);
    setHistory((data || []) as QuizAttempt[]);
  };

  useEffect(() => {
    void loadHistory();
  }, [user]);

  // Quiz timer runs only while quiz is active and unsubmitted
  useEffect(() => {
    if (!attemptId || submittedResults) return;
    const id = window.setInterval(() => setElapsedSeconds((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [attemptId, submittedResults]);

  const startQuiz = async () => {
    if (!supabase || !user) return;
    if (!topic.trim() && !documentId) {
      setErrorMsg('Enter a topic (for example: Python variables) to generate a quiz.');
      return;
    }

    setErrorMsg(null);
    setAiMissingMsg(null);
    setSubmittedResults(null);
    setAnswers({});
    setElapsedSeconds(0);
    setGenerating(true);

    try {
      let sourceText = '';
      if (documentId) {
        const { data: doc } = await supabase
          .from('uploaded_documents')
          .select('extracted_text')
          .eq('id', documentId)
          .maybeSingle();
        sourceText = doc?.extracted_text || '';
      }

      // Exclude prior prompts for repeated attempts on the same topic
      const { data: prevQs } = await supabase
        .from('quiz_questions')
        .select('prompt')
        .eq('user_id', user.id)
        .eq('topic', topic.trim())
        .limit(20);

      const excludePrompts = (prevQs || []).map((q) => q.prompt as string);

      const res = await apiRequest<{ questions: GeneratedQuestion[] }>('/api/ai/quiz', {
        method: 'POST',
        body: {
          subject: subject.trim(),
          topic: topic.trim() || 'Uploaded Study Material',
          difficulty,
          count: questionCount,
          sourceText,
          excludePrompts,
          preferredLanguage: profile?.preferred_language || 'English',
        },
      });

      const { data: attemptRow, error: attErr } = await supabase
        .from('quiz_attempts')
        .insert({
          user_id: user.id,
          session_id: sessionId || null,
          document_id: documentId || null,
          subject: subject.trim(),
          topic: topic.trim() || 'Uploaded Material',
          difficulty,
          total_questions: res.questions.length,
          status: 'in_progress',
        })
        .select('id')
        .single();

      if (attErr || !attemptRow) throw new Error(attErr?.message || 'Failed to create quiz attempt.');

      const { data: insertedQs, error: qErr } = await supabase
        .from('quiz_questions')
        .insert(
          res.questions.map((q) => ({
            user_id: user.id,
            attempt_id: attemptRow.id,
            question_index: q.question_index,
            question_type: q.question_type,
            topic: q.topic,
            difficulty: q.difficulty,
            prompt: q.prompt,
            options: q.options,
            correct_answer: q.correct_answer,
            explanation: q.explanation,
          }))
        )
        .select('*');

      if (qErr || !insertedQs) throw new Error(qErr?.message || 'Failed to save quiz questions.');

      setAttemptId(attemptRow.id);
      setQuestions((insertedQs as QuizQuestion[]).sort((a, b) => a.question_index - b.question_index));
    } catch (err) {
      if (err instanceof ApiClientError && err.code === 'AI_NOT_CONFIGURED') {
        setAiMissingMsg(err.message);
      } else {
        setErrorMsg(err instanceof Error ? err.message : 'Unable to start quiz.');
      }
    } finally {
      setGenerating(false);
    }
  };

  const submitQuiz = async () => {
    if (!supabase || !user || !attemptId) return;
    setSubmitting(true);
    setErrorMsg(null);

    try {
      const res = await apiRequest<{
        correctCount: number;
        totalQuestions: number;
        scorePercentage: number;
        motivation: string;
        results: GradedResult[];
      }>('/api/ai/evaluate-quiz', {
        method: 'POST',
        body: {
          subject,
          topic,
          items: questions.map((q) => ({
            questionId: q.id,
            questionType: q.question_type,
            prompt: q.prompt,
            correctAnswer: q.correct_answer,
            studentAnswer: answers[q.id] || '',
            explanation: q.explanation,
          })),
        },
      });

      const weakSet = Array.from(
        new Set(
          res.results
            .filter((r) => !r.isCorrect)
            .map((r) => questions.find((q) => q.id === r.questionId)?.topic || topic)
        )
      );

      await supabase.from('quiz_answers').insert(
        res.results.map((r) => ({
          user_id: user.id,
          attempt_id: attemptId,
          question_id: r.questionId,
          student_answer: answers[r.questionId] || '',
          is_correct: r.isCorrect,
          ai_feedback: r.aiFeedback,
        }))
      );

      await supabase
        .from('quiz_attempts')
        .update({
          correct_count: res.correctCount,
          score_percentage: res.scorePercentage,
          time_taken_seconds: elapsedSeconds,
          status: 'submitted',
          feedback_summary: res.motivation,
          recommended_revision_topics: weakSet,
          submitted_at: new Date().toISOString(),
        })
        .eq('id', attemptId);

      await supabase.from('progress_records').insert({
        user_id: user.id,
        record_date: new Date().toISOString().slice(0, 10),
        subject,
        topic: topic || subject,
        quiz_score: res.scorePercentage,
      });

      setSubmittedResults(res);
      await loadHistory();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to submit quiz.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AppShell
      title="Quiz Centre"
      subtitle="Practice with fresh questions generated from your timetable and uploaded notes."
    >
      <div className="space-y-6">
        {aiMissingMsg && <AISetupNotice message={aiMissingMsg} />}
        {errorMsg && (
          <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-sm text-rose-800">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Quiz Generator Card */}
        <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 grid gap-4 sm:grid-cols-5 items-end">
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">Subject</label>
            <input
              type="text"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">Topic</label>
            <input
              type="text"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="e.g., Python Variables and Data Types"
              className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">Difficulty &amp; Count</label>
            <div className="mt-1 flex gap-2">
              <select
                value={difficulty}
                onChange={(e) => setDifficulty(e.target.value as KnowledgeLevel)}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-2 text-xs"
              >
                <option value="Beginner">Beginner</option>
                <option value="Intermediate">Intermediate</option>
                <option value="Advanced">Advanced</option>
              </select>
              <select
                value={questionCount}
                onChange={(e) => setQuestionCount(Number(e.target.value))}
                className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-2 text-xs"
              >
                <option value={3}>3 Qs</option>
                <option value={5}>5 Qs</option>
                <option value={8}>8 Qs</option>
              </select>
            </div>
          </div>
          <button
            type="button"
            disabled={generating}
            onClick={() => void startQuiz()}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
          >
            {generating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
            {generating ? 'Creating...' : 'Start Quiz'}
          </button>
        </div>

        {/* Active Quiz */}
        {questions.length > 0 && (
          <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
              <div>
                <h2 className="font-display text-base font-bold">
                  {subject}: {topic}
                </h2>
                <p className="text-xs text-slate-500">
                  Difficulty: {difficulty} • Answers are hidden until you submit.
                </p>
              </div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 dark:bg-slate-800 px-3 py-1 text-xs font-semibold">
                <Clock className="h-3.5 w-3.5 text-indigo-600" />
                {Math.floor(elapsedSeconds / 60)}m {elapsedSeconds % 60}s
              </span>
            </div>

            {submittedResults && (
              <div className="rounded-2xl border border-indigo-200 bg-indigo-50/80 dark:border-indigo-900 dark:bg-indigo-950/40 p-5 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-display text-lg font-bold text-indigo-900 dark:text-indigo-100">
                    Score: {submittedResults.correctCount} / {submittedResults.totalQuestions} (
                    {submittedResults.scorePercentage}%)
                  </p>
                  <button
                    type="button"
                    onClick={() => void startQuiz()}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
                  >
                    <RefreshCw className="h-3.5 w-3.5" /> Try New Questions
                  </button>
                </div>
                <p className="text-sm text-indigo-950 dark:text-indigo-200">{submittedResults.motivation}</p>
                {submittedResults.scorePercentage < 70 && (
                  <Link
                    to={`/teacher?topic=${encodeURIComponent(topic)}`}
                    className="inline-block text-xs font-semibold text-indigo-700 dark:text-indigo-300 underline"
                  >
                    Review &ldquo;{topic}&rdquo; calmly with AI Personal Teacher →
                  </Link>
                )}
              </div>
            )}

            <div className="space-y-4">
              {questions.map((q, idx) => {
                const graded = submittedResults?.results.find((r) => r.questionId === q.id);
                return (
                  <div
                    key={q.id}
                    className="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/30 p-4 space-y-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="font-semibold text-sm">
                        {idx + 1}. {q.prompt}
                      </p>
                      <span className="shrink-0 rounded-full bg-white dark:bg-slate-800 px-2 py-0.5 text-[11px] font-medium text-slate-500 border border-slate-200 dark:border-slate-700">
                        {q.question_type}
                      </span>
                    </div>

                    {q.options && q.options.length > 0 ? (
                      <div className="grid gap-2 sm:grid-cols-2">
                        {q.options.map((opt) => (
                          <label
                            key={opt}
                            className={`flex items-center gap-2.5 rounded-xl border p-3 text-sm cursor-pointer transition-colors ${
                              answers[q.id] === opt
                                ? 'border-indigo-600 bg-indigo-50 dark:bg-indigo-950/50'
                                : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900'
                            }`}
                          >
                            <input
                              type="radio"
                              name={`q-${q.id}`}
                              disabled={Boolean(submittedResults)}
                              checked={answers[q.id] === opt}
                              onChange={() => setAnswers((prev) => ({ ...prev, [q.id]: opt }))}
                            />
                            <span>{opt}</span>
                          </label>
                        ))}
                      </div>
                    ) : (
                      <textarea
                        rows={q.question_type === 'coding' ? 4 : 2}
                        disabled={Boolean(submittedResults)}
                        value={answers[q.id] || ''}
                        onChange={(e) => setAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))}
                        placeholder="Type your answer here..."
                        className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 p-3 text-sm"
                      />
                    )}

                    {/* Reveal explanation ONLY after submission */}
                    {graded && (
                      <div
                        className={`rounded-xl p-3 text-xs space-y-1 ${
                          graded.isCorrect
                            ? 'bg-emerald-50 text-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200'
                            : 'bg-amber-50 text-amber-900 dark:bg-amber-950/40 dark:text-amber-200'
                        }`}
                      >
                        <p className="font-semibold flex items-center gap-1.5">
                          {graded.isCorrect ? (
                            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                          ) : (
                            <XCircle className="h-4 w-4 text-amber-600" />
                          )}
                          {graded.isCorrect ? 'Correct!' : `Expected answer: ${q.correct_answer}`}
                        </p>
                        <p>{graded.aiFeedback || q.explanation}</p>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {!submittedResults && (
              <button
                type="button"
                disabled={submitting}
                onClick={() => void submitQuiz()}
                className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
              >
                {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                Submit Quiz &amp; See Feedback
              </button>
            )}
          </div>
        )}

        {/* Recent Quiz Attempts */}
        <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <h2 className="font-display text-base font-bold flex items-center gap-2 mb-3">
            <HelpCircle className="h-4 w-4 text-indigo-600" />
            Recent Quiz History
          </h2>
          {history.length === 0 ? (
            <p className="text-sm text-slate-500">No quizzes attempted yet.</p>
          ) : (
            <div className="space-y-2">
              {history.map((h) => (
                <div
                  key={h.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-100 dark:border-slate-800 px-3.5 py-2.5 text-sm"
                >
                  <div>
                    <span className="font-semibold">{h.topic}</span>
                    <span className="text-xs text-slate-500 ml-2">
                      ({h.subject} • {h.difficulty})
                    </span>
                  </div>
                  <div className="text-xs font-semibold text-indigo-600">
                    {h.status === 'submitted'
                      ? `${h.correct_count}/${h.total_questions} (${h.score_percentage}%)`
                      : 'In Progress'}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
}
