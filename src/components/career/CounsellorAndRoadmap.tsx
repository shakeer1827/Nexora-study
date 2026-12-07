import { useState } from 'react';
import {
  AlertCircle,
  Bell,
  Bookmark,
  Bot,
  CheckCircle2,
  Circle,
  ExternalLink,
  Loader2,
  Map as MapIcon,
  Plus,
  Send,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { MarkdownContent } from '../MarkdownContent';
import type { CounsellorMessage } from '../../lib/careerStorage';
import type {
  CareerDeadlineReminder,
  CareerEducationStage,
  CareerRoadmap,
  CounsellorRecommendation,
  SavedCareerItem,
} from '../../types/career';

const INTEREST_OPTIONS = [
  'Mathematics & Problem Solving',
  'Coding & Software',
  'Biology & Medicine',
  'Business, Finance & Accounting',
  'Law, Civics & Public Policy',
  'Hands-on Machines & Electronics',
  'Teaching & Academics',
  'Architecture & Visual Design',
];

interface CounsellorSectionProps {
  educationStage: CareerEducationStage;
  messages: CounsellorMessage[];
  onAppendMessage: (
    msg: Omit<CounsellorMessage, 'id' | 'created_at'>,
    intakeSnapshot?: Record<string, unknown>
  ) => Promise<void>;
  onSaveItem: (item: Omit<SavedCareerItem, 'id' | 'created_at'>) => Promise<void>;
  onCreateRoadmapFromGoal: (targetCareer: string, focusNote?: string) => Promise<void>;
}

export function AICounsellorSection({
  educationStage,
  messages,
  onAppendMessage,
  onSaveItem,
  onCreateRoadmapFromGoal,
}: CounsellorSectionProps) {
  const [favoriteSubjects, setFavoriteSubjects] = useState('');
  const [learningStyle, setLearningStyle] = useState('Balanced Theory & Practical');
  const [careerPreference, setCareerPreference] = useState('');
  const [sectorInterest, setSectorInterest] = useState('Open to Government, Private, or Higher Studies');
  const [preferredLocation, setPreferredLocation] = useState('Andhra Pradesh / India');
  const [financialNeed, setFinancialNeed] = useState('Looking for affordable govt colleges / scholarships');
  const [selectedInterests, setSelectedInterests] = useState<string[]>([]);
  const [followUpText, setFollowUpText] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [creatingGoal, setCreatingGoal] = useState<string | null>(null);

  function toggleInterest(tag: string) {
    setSelectedInterests((prev) =>
      prev.includes(tag) ? prev.filter((item) => item !== tag) : [...prev, tag]
    );
  }

  function buildIntakeSnapshot() {
    return {
      favoriteSubjects,
      learningStyle,
      careerPreference,
      sectorInterest,
      preferredLocation,
      financialNeed,
      interests: selectedInterests,
    };
  }

  async function runCounsellor(customQuestion?: string) {
    setErrorMsg(null);
    const intake = buildIntakeSnapshot();
    const userDisplayMessage =
      customQuestion?.trim() ||
      `Career Assessment (${educationStage}) — Subjects: ${favoriteSubjects || 'Exploring'} • Interests: ${
        selectedInterests.join(', ') || 'General'
      } • Goal: ${careerPreference || 'Seeking guidance'}`;

    setLoading(true);
    try {
      await onAppendMessage({ role: 'user', content: userDisplayMessage }, intake);
      const data = await apiRequest<{
        reply: string;
        disclaimer: string;
        recommendations: CounsellorRecommendation[];
      }>('/api/career/counsel', {
        method: 'POST',
        body: {
          educationStage,
          intake,
          question: customQuestion?.trim() || '',
          history: messages.slice(-6).map((m) => ({ role: m.role, content: m.content })),
        },
      });

      await onAppendMessage(
        {
          role: 'assistant',
          content: `${data.reply}\n\nNote: ${data.disclaimer}`,
          recommendations: data.recommendations,
        },
        intake
      );
      if (customQuestion) setFollowUpText('');
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Could not reach AI Career Counsellor. Please verify your login and AI configuration.'
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-5">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 dark:bg-indigo-950/60 px-3 py-1 text-xs font-semibold text-indigo-700 dark:text-indigo-300">
            <Bot className="h-3.5 w-3.5" /> Unbiased AI Career Counsellor
          </span>
          <h2 className="mt-2 font-display text-xl sm:text-2xl font-bold">
            7-Question Career Assessment &amp; Interactive Mentor
          </h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Unlike generic tools that push everyone into one stream, our AI counsellor evaluates your actual subjects, learning style, budget, and interests across Engineering, Medical, Commerce, Arts, Law, Diploma, ITI, and Civil Services.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 text-xs">
          <label className="space-y-1">
            <span className="font-semibold text-slate-700 dark:text-slate-200">
              1. Favorite / Strong Subjects
            </span>
            <input
              type="text"
              value={favoriteSubjects}
              onChange={(e) => setFavoriteSubjects(e.target.value)}
              placeholder="e.g. Biology & Chemistry, or Maths & Computers, or Economics"
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm"
            />
          </label>

          <label className="space-y-1">
            <span className="font-semibold text-slate-700 dark:text-slate-200">
              2. Preferred Learning Style
            </span>
            <select
              value={learningStyle}
              onChange={(e) => setLearningStyle(e.target.value)}
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm"
            >
              <option>Hands-on Practical &amp; Workshop Oriented</option>
              <option>Deep Conceptual Study &amp; Competitive Exams</option>
              <option>Balanced Theory &amp; Practical</option>
              <option>Creative / Communication &amp; People Focused</option>
            </select>
          </label>

          <label className="space-y-1">
            <span className="font-semibold text-slate-700 dark:text-slate-200">
              3. Sector &amp; Future Focus
            </span>
            <select
              value={sectorInterest}
              onChange={(e) => setSectorInterest(e.target.value)}
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm"
            >
              <option>Open to Government, Private, or Higher Studies</option>
              <option>Government Services / PSU / Civil Services</option>
              <option>Private Industry / Corporate / Tech Career</option>
              <option>Healthcare / Medical Practice</option>
              <option>Higher Studies / Research / Studying Abroad</option>
              <option>Early Earning / Job Right After Diploma or Degree</option>
            </select>
          </label>

          <label className="space-y-1">
            <span className="font-semibold text-slate-700 dark:text-slate-200">
              4. Budget &amp; Financial Aid Need
            </span>
            <select
              value={financialNeed}
              onChange={(e) => setFinancialNeed(e.target.value)}
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm"
            >
              <option>Looking for affordable govt colleges / scholarships</option>
              <option>Moderate budget (under ₹1.5L/year with fee aid)</option>
              <option>Flexible for top autonomous/private universities</option>
              <option>Need early employment (2-3 year job-ready pathway)</option>
            </select>
          </label>

          <label className="space-y-1">
            <span className="font-semibold text-slate-700 dark:text-slate-200">
              5. Preferred Location / State
            </span>
            <input
              type="text"
              value={preferredLocation}
              onChange={(e) => setPreferredLocation(e.target.value)}
              placeholder="e.g. Andhra Pradesh, Telangana, Anywhere in India"
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm"
            />
          </label>

          <label className="space-y-1">
            <span className="font-semibold text-slate-700 dark:text-slate-200">
              6. Dream Role or Confusion Right Now
            </span>
            <input
              type="text"
              value={careerPreference}
              onChange={(e) => setCareerPreference(e.target.value)}
              placeholder="e.g. Confused between MPC & Diploma, or CA vs BBA"
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm"
            />
          </label>
        </div>

        <div className="space-y-2">
          <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">
            7. Select Your Natural Interests (Choose any that excite you):
          </p>
          <div className="flex flex-wrap gap-2">
            {INTEREST_OPTIONS.map((tag) => {
              const active = selectedInterests.includes(tag);
              return (
                <button
                  key={tag}
                  type="button"
                  onClick={() => toggleInterest(tag)}
                  className={`rounded-xl px-3 py-1.5 text-xs font-semibold border transition ${
                    active
                      ? 'border-indigo-600 bg-indigo-600 text-white'
                      : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  {tag}
                </button>
              );
            })}
          </div>
        </div>

        {errorMsg && (
          <div className="rounded-xl border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/30 p-3 text-xs text-rose-700 dark:text-rose-300 flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            disabled={loading}
            onClick={() => runCounsellor()}
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-purple-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:opacity-95 disabled:opacity-60"
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
            Get Personalized AI Career Assessment
          </button>
          <span className="text-xs text-slate-500">Current stage sent to AI: {educationStage}</span>
        </div>
      </div>

      {/* Conversation History + Structured Cards */}
      <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-4">
        <h3 className="font-display text-base font-bold">Counselling Session &amp; Recommendations</h3>

        {messages.length === 0 ? (
          <p className="text-sm text-slate-500">
            Complete the 7-point check above or type any career question below (for example: &ldquo;After AP POLYCET Diploma CSE, should I do B.Tech via ECET or join a software job?&rdquo;).
          </p>
        ) : (
          <div className="space-y-4 max-h-[540px] overflow-y-auto pr-1">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`rounded-2xl p-4 text-sm ${
                  msg.role === 'user'
                    ? 'bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-100 dark:border-indigo-900 ml-4 sm:ml-12'
                    : 'bg-slate-50 dark:bg-slate-800/70 border border-slate-200/80 dark:border-slate-700 mr-2 sm:mr-6 space-y-3'
                }`}
              >
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                  {msg.role === 'user' ? 'You' : 'NEXORA STUDY AI Career Counsellor'}
                </p>
                {msg.role === 'user' ? (
                  <p className="whitespace-pre-line text-slate-800 dark:text-slate-200 leading-relaxed">{msg.content}</p>
                ) : (
                  <MarkdownContent content={msg.content} />
                )}

                {Array.isArray(msg.recommendations) && msg.recommendations.length > 0 && (
                  <div className="grid gap-3 md:grid-cols-2 pt-2">
                    {msg.recommendations.map((rec, idx) => (
                      <div
                        key={`${msg.id}-${idx}`}
                        className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-3.5 space-y-2 text-xs"
                      >
                        <p className="font-display text-sm font-bold text-indigo-700 dark:text-indigo-300">
                          {rec.pathwayTitle}
                        </p>
                        {rec.suitabilitySummary && (
                          <p className="font-medium text-emerald-700 dark:text-emerald-400">{rec.suitabilitySummary}</p>
                        )}
                        <p className="text-slate-600 dark:text-slate-300">{rec.whyRecommended}</p>
                        {rec.relevantExams.length > 0 && (
                          <p className="text-slate-500">
                            <strong>Exams:</strong> {rec.relevantExams.join(', ')}
                          </p>
                        )}
                        {rec.nextSteps.length > 0 && (
                          <ul className="list-disc pl-4 text-slate-600 dark:text-slate-400 space-y-0.5">
                            {rec.nextSteps.map((step) => (
                              <li key={step}>{step}</li>
                            ))}
                          </ul>
                        )}
                        <div className="pt-2 flex flex-wrap gap-2">
                          <button
                            type="button"
                            disabled={creatingGoal === rec.pathwayTitle}
                            onClick={async () => {
                              setCreatingGoal(rec.pathwayTitle);
                              try {
                                await onCreateRoadmapFromGoal(rec.pathwayTitle, rec.whyRecommended);
                              } finally {
                                setCreatingGoal(null);
                              }
                            }}
                            className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
                          >
                            <MapIcon className="h-3 w-3" />
                            {creatingGoal === rec.pathwayTitle ? 'Generating...' : 'Convert to Roadmap'}
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              onSaveItem({
                                item_type: 'counsellor_note',
                                item_id: `${msg.id}-${idx}`,
                                title: rec.pathwayTitle,
                                subtitle: rec.suitabilitySummary || rec.whyRecommended.slice(0, 120),
                                application_status: 'saved',
                              })
                            }
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1 text-[11px] font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
                          >
                            <Bookmark className="h-3 w-3" /> Save Idea
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!followUpText.trim() || loading) return;
            runCounsellor(followUpText);
          }}
          className="flex gap-2 pt-2 border-t border-slate-100 dark:border-slate-800"
        >
          <input
            type="text"
            value={followUpText}
            onChange={(e) => setFollowUpText(e.target.value)}
            placeholder="Ask a follow-up question (e.g. Compare Polytechnic CSE vs Inter MPC for my situation)..."
            className="flex-1 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none"
          />
          <button
            type="submit"
            disabled={loading || !followUpText.trim()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
          >
            <Send className="h-4 w-4" /> Ask
          </button>
        </form>
      </div>
    </div>
  );
}

interface RoadmapSectionProps {
  educationStage: CareerEducationStage;
  roadmaps: CareerRoadmap[];
  reminders: CareerDeadlineReminder[];
  onSeedStarter: () => Promise<void>;
  onCreateCustomAIRoadmap: (targetCareer: string, focusNote?: string) => Promise<void>;
  onToggleStep: (roadmapId: string, stepId: string, isCompleted: boolean) => Promise<void>;
  onAddCustomStep: (
    roadmapId: string,
    step: { title: string; description: string; category: string }
  ) => Promise<void>;
  onDismissReminder: (reminderId: string) => Promise<void>;
}

export function CareerRoadmapSection({
  educationStage,
  roadmaps,
  reminders,
  onSeedStarter,
  onCreateCustomAIRoadmap,
  onToggleStep,
  onAddCustomStep,
  onDismissReminder,
}: RoadmapSectionProps) {
  const [targetCareer, setTargetCareer] = useState('');
  const [generating, setGenerating] = useState(false);
  const [genError, setGenError] = useState<string | null>(null);
  const [activeRoadmapId, setActiveRoadmapId] = useState<string | null>(null);
  const [newStepTitle, setNewStepTitle] = useState('');
  const [newStepDesc, setNewStepDesc] = useState('');

  const activeRoadmap =
    roadmaps.find((r) => r.id === activeRoadmapId) || roadmaps[0] || null;

  const completedCount = activeRoadmap
    ? activeRoadmap.steps.filter((s) => s.is_completed).length
    : 0;
  const totalSteps = activeRoadmap ? activeRoadmap.steps.length : 0;
  const progressPct = totalSteps > 0 ? Math.round((completedCount / totalSteps) * 100) : 0;

  async function handleGenerateCustom() {
    if (!targetCareer.trim()) return;
    setGenerating(true);
    setGenError(null);
    try {
      await onCreateCustomAIRoadmap(targetCareer.trim());
      setTargetCareer('');
    } catch (err) {
      setGenError(err instanceof Error ? err.message : 'Could not generate AI roadmap.');
    } finally {
      setGenerating(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Builder Header */}
      <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-purple-50 dark:bg-purple-950/60 px-3 py-1 text-xs font-semibold text-purple-700 dark:text-purple-300">
              <MapIcon className="h-3.5 w-3.5" /> My Career Roadmap &amp; Deadline Tracker
            </span>
            <h2 className="mt-2 font-display text-xl sm:text-2xl font-bold">
              Step-by-Step Education &amp; Career Checklist
            </h2>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              Start with our verified starter template for <strong>{educationStage}</strong> or generate a tailored AI roadmap for any specific career target.
            </p>
          </div>
          <button
            type="button"
            onClick={onSeedStarter}
            className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 dark:border-indigo-800 bg-indigo-50 dark:bg-indigo-950/40 px-3.5 py-2 text-xs font-semibold text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100 dark:hover:bg-indigo-900/50"
          >
            <Plus className="h-3.5 w-3.5" /> Add Starter Roadmap ({educationStage})
          </button>
        </div>

        <div className="flex flex-col sm:flex-row gap-2">
          <input
            type="text"
            value={targetCareer}
            onChange={(e) => setTargetCareer(e.target.value)}
            placeholder="Enter custom goal (e.g. Embedded Systems Engineer, NEET MBBS, Chartered Accountant, SSC JE)"
            className="flex-1 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none"
          />
          <button
            type="button"
            disabled={generating || !targetCareer.trim()}
            onClick={handleGenerateCustom}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-purple-600 px-5 py-2.5 text-sm font-semibold text-white hover:opacity-95 disabled:opacity-60"
          >
            {generating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
            Generate AI Roadmap
          </button>
        </div>

        {genError && <p className="text-xs text-rose-600">{genError}</p>}
      </div>

      {/* Roadmaps Switcher + Checklist */}
      {roadmaps.length > 0 && activeRoadmap ? (
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="lg:col-span-2 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-5">
            {roadmaps.length > 1 && (
              <div className="flex flex-wrap gap-2">
                {roadmaps.map((rm) => (
                  <button
                    key={rm.id}
                    type="button"
                    onClick={() => setActiveRoadmapId(rm.id)}
                    className={`rounded-xl px-3 py-1.5 text-xs font-semibold border transition ${
                      rm.id === activeRoadmap.id
                        ? 'border-indigo-600 bg-indigo-600 text-white'
                        : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {rm.title}
                  </button>
                ))}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="font-display text-lg font-bold">{activeRoadmap.title}</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">{activeRoadmap.summary}</p>
              </div>
              <span className="rounded-xl bg-emerald-50 dark:bg-emerald-950/60 px-3 py-1 text-xs font-bold text-emerald-700 dark:text-emerald-300">
                {completedCount}/{totalSteps} Done ({progressPct}%)
              </span>
            </div>

            <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
              <div
                className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-emerald-500 transition-all duration-300"
                style={{ width: `${progressPct}%` }}
              />
            </div>

            <div className="space-y-3">
              {activeRoadmap.steps.map((step) => (
                <div
                  key={step.id}
                  className={`sv-tile-hover rounded-xl border p-4 flex items-start gap-3 transition ${
                    step.is_completed
                      ? 'border-emerald-200 dark:border-emerald-900/70 bg-emerald-50/40 dark:bg-emerald-950/20'
                      : 'border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/40'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onToggleStep(activeRoadmap.id, step.id, !step.is_completed)}
                    className="mt-0.5 text-indigo-600 dark:text-indigo-400 shrink-0"
                    aria-label={step.is_completed ? 'Mark incomplete' : 'Mark complete'}
                  >
                    {step.is_completed ? (
                      <CheckCircle2 className="h-5 w-5 text-emerald-500" />
                    ) : (
                      <Circle className="h-5 w-5 text-slate-400" />
                    )}
                  </button>
                  <div className="flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 px-2 py-0.5 text-[10px] font-bold uppercase text-indigo-600 dark:text-indigo-400">
                        {step.category}
                      </span>
                      <p
                        className={`font-semibold text-sm ${
                          step.is_completed ? 'line-through text-slate-400' : 'text-slate-900 dark:text-slate-100'
                        }`}
                      >
                        {step.step_order}. {step.title}
                      </p>
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">{step.description}</p>
                    {step.official_url && (
                      <a
                        href={step.official_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline"
                      >
                        Official Reference <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                  </div>
                </div>
              ))}
            </div>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!newStepTitle.trim()) return;
                await onAddCustomStep(activeRoadmap.id, {
                  title: newStepTitle.trim(),
                  description: newStepDesc.trim() || 'Custom personal career milestone.',
                  category: 'Custom',
                });
                setNewStepTitle('');
                setNewStepDesc('');
              }}
              className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-4 space-y-2.5"
            >
              <p className="text-xs font-bold text-slate-700 dark:text-slate-200">Add Custom Milestone Step</p>
              <div className="grid gap-2 sm:grid-cols-2">
                <input
                  type="text"
                  value={newStepTitle}
                  onChange={(e) => setNewStepTitle(e.target.value)}
                  placeholder="Step title (e.g. Build portfolio project)"
                  className="rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs"
                />
                <input
                  type="text"
                  value={newStepDesc}
                  onChange={(e) => setNewStepDesc(e.target.value)}
                  placeholder="Short note or target checklist detail"
                  className="rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs"
                />
              </div>
              <button
                type="submit"
                className="inline-flex items-center gap-1 rounded-xl bg-slate-900 dark:bg-indigo-600 px-3.5 py-1.5 text-xs font-semibold text-white"
              >
                <Plus className="h-3.5 w-3.5" /> Add Step
              </button>
            </form>
          </div>

          {/* Right Sidebar: Scheduled Exam & Scholarship Reminders */}
          <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4 h-fit">
            <div className="flex items-center gap-2">
              <Bell className="h-4 w-4 text-amber-500" />
              <h3 className="font-display text-base font-bold">My Exam &amp; Scholarship Reminders</h3>
            </div>
            {reminders.length === 0 ? (
              <p className="text-xs text-slate-500">
                No career reminders yet. Use &ldquo;Set Reminder&rdquo; on any Entrance Exam or &ldquo;Add Portal Alert&rdquo; on any Scholarship card to track deadlines here and in Notifications.
              </p>
            ) : (
              <div className="space-y-2.5">
                {reminders.map((rem) => (
                  <div
                    key={rem.id}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 p-3 text-xs space-y-1"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="font-bold text-slate-900 dark:text-slate-100">{rem.title}</p>
                      <button
                        type="button"
                        onClick={() => onDismissReminder(rem.id)}
                        className="text-slate-400 hover:text-rose-500"
                        title="Dismiss reminder"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <p className="font-semibold text-indigo-600 dark:text-indigo-400">Date: {rem.reminder_date}</p>
                    {rem.notes && <p className="text-slate-500">{rem.notes}</p>}
                    {rem.official_url && (
                      <a
                        href={rem.official_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-semibold text-indigo-600 dark:text-indigo-400 hover:underline"
                      >
                        Open Portal <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-8 text-center space-y-3">
          <MapIcon className="mx-auto h-10 w-10 text-indigo-500" />
          <h3 className="font-display text-lg font-bold">Start Your Career Roadmap</h3>
          <p className="text-sm text-slate-500 max-w-lg mx-auto">
            Click &ldquo;Add Starter Roadmap ({educationStage})&rdquo; above for an instant structured plan, or enter a dream career above and let AI build a custom roadmap for you.
          </p>
        </div>
      )}
    </div>
  );
}
