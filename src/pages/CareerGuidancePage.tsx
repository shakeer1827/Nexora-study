import { useEffect, useMemo, useState } from 'react';
import {
  Award,
  Bookmark,
  Bot,
  Building,
  Compass,
  Cpu,
  Database,
  ExternalLink,
  FileText,
  GraduationCap,
  Layers,
  Loader2,
  Map as MapIcon,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { AppShell } from '../components/AppShell';
import { BTechBranchCompare } from '../components/career/BTechBranchCompare';
import {
  After10thSection,
  After12thSection,
  DiplomaPlannerSection,
} from '../components/career/CareerPathwaysSections';
import {
  AICounsellorSection,
  CareerRoadmapSection,
} from '../components/career/CounsellorAndRoadmap';
import {
  CollegeFinderSection,
  EntranceExamsSection,
  ScholarshipsSection,
} from '../components/career/ExamsScholarshipsColleges';
import { useAuth } from '../contexts/AuthContext';
import {
  DATA_VERIFIED_DATE,
  ENTRANCE_EXAMS,
  SCHOLARSHIPS,
  STAGE_RECOMMENDED_TABS,
} from '../data/careerData';
import { apiRequest } from '../lib/api';
import {
  addCareerReminder,
  addCustomRoadmapStep,
  appendCounsellorMessage,
  createCareerRoadmap,
  defaultCareerProfile,
  dismissCareerReminder,
  loadCareerWorkspace,
  removeSavedCareerItem,
  saveCareerProfile,
  seedStarterRoadmapForStage,
  toggleRoadmapStepCompletion,
  updateSavedCareerStatus,
  upsertSavedCareerItem,
  type CareerWorkspaceData,
  type CounsellorMessage,
} from '../lib/careerStorage';
import {
  CAREER_EDUCATION_STAGES,
  type CareerDeadlineReminder,
  type CareerEducationStage,
  type CareerSectionTab,
  type SavedCareerItem,
} from '../types/career';

const SECTION_TABS: Array<{ id: CareerSectionTab; num: number; label: string; icon: typeof Compass }> = [
  { id: 'explore', num: 1, label: 'Explore Careers', icon: Compass },
  { id: 'after-10th', num: 2, label: 'After 10th Guidance', icon: Layers },
  { id: 'after-12th', num: 3, label: 'After 12th Guidance', icon: GraduationCap },
  { id: 'diploma', num: 4, label: 'Diploma Career Planner', icon: Building },
  { id: 'btech', num: 5, label: 'B.Tech & Engineering', icon: Cpu },
  { id: 'exams', num: 6, label: 'Entrance Exams', icon: FileText },
  { id: 'scholarships', num: 7, label: 'Scholarships & Aid', icon: Award },
  { id: 'colleges', num: 8, label: 'College Finder', icon: Building },
  { id: 'counsellor', num: 9, label: 'AI Career Counsellor', icon: Bot },
  { id: 'roadmap', num: 10, label: 'My Career Roadmap', icon: MapIcon },
];

export function CareerGuidancePage() {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState<CareerSectionTab>('explore');
  const [loading, setLoading] = useState(true);
  const [showSavedDrawer, setShowSavedDrawer] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [workspace, setWorkspace] = useState<CareerWorkspaceData>({
    profile: defaultCareerProfile(),
    savedItems: [],
    roadmaps: [],
    reminders: [],
    counsellorMessages: [],
    schemaMigrationNeeded: false,
  });

  useEffect(() => {
    if (!user?.id) return;
    let active = true;
    setLoading(true);
    loadCareerWorkspace(user.id)
      .then((data) => {
        if (active) setWorkspace(data);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [user?.id]);

  function showToast(msg: string) {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 3200);
  }

  const stage = workspace.profile.education_stage;
  const stageMeta = STAGE_RECOMMENDED_TABS[stage];

  const stageRelevantExams = useMemo(
    () => ENTRANCE_EXAMS.filter((e) => e.targetStages.includes(stage)),
    [stage]
  );

  const stageRelevantScholarships = useMemo(
    () => SCHOLARSHIPS.filter((s) => s.eligibleStages.includes(stage)),
    [stage]
  );

  async function handleSelectStage(newStage: CareerEducationStage) {
    if (!user?.id) return;
    const updatedProfile = { ...workspace.profile, education_stage: newStage };
    setWorkspace((prev) => ({ ...prev, profile: updatedProfile }));
    try {
      await saveCareerProfile(user.id, updatedProfile);
      showToast(`Personalized paths updated for: ${newStage}`);
    } catch {
      showToast('Updated view locally.');
    }
  }

  async function handleSaveItem(item: Omit<SavedCareerItem, 'id' | 'created_at'>) {
    if (!user?.id) return;
    const saved = await upsertSavedCareerItem(user.id, item);
    setWorkspace((prev) => {
      const idx = prev.savedItems.findIndex(
        (s) => s.item_type === saved.item_type && s.item_id === saved.item_id
      );
      const next = [...prev.savedItems];
      if (idx >= 0) next[idx] = saved;
      else next.unshift(saved);
      return { ...prev, savedItems: next };
    });
    showToast(`Saved "${saved.title}" to My Career Bookmarks`);
  }

  async function handleStatusChange(savedId: string, status: SavedCareerItem['application_status']) {
    if (!user?.id) return;
    await updateSavedCareerStatus(user.id, savedId, status);
    setWorkspace((prev) => ({
      ...prev,
      savedItems: prev.savedItems.map((s) => (s.id === savedId ? { ...s, application_status: status } : s)),
    }));
  }

  async function handleRemoveSaved(savedId: string) {
    if (!user?.id) return;
    await removeSavedCareerItem(user.id, savedId);
    setWorkspace((prev) => ({
      ...prev,
      savedItems: prev.savedItems.filter((s) => s.id !== savedId),
    }));
  }

  async function handleAddReminder(reminder: Omit<CareerDeadlineReminder, 'id'>) {
    if (!user?.id) return;
    const created = await addCareerReminder(user.id, reminder);
    setWorkspace((prev) => ({ ...prev, reminders: [...prev.reminders, created] }));
    showToast(`Reminder saved for ${created.reminder_date}`);
  }

  async function handleDismissReminder(reminderId: string) {
    if (!user?.id) return;
    await dismissCareerReminder(user.id, reminderId);
    setWorkspace((prev) => ({
      ...prev,
      reminders: prev.reminders.filter((r) => r.id !== reminderId),
    }));
  }

  async function handleAppendMessage(
    msg: Omit<CounsellorMessage, 'id' | 'created_at'>,
    intakeSnapshot?: Record<string, unknown>
  ) {
    if (!user?.id) return;
    const saved = await appendCounsellorMessage(user.id, msg, intakeSnapshot);
    setWorkspace((prev) => ({
      ...prev,
      counsellorMessages: [...prev.counsellorMessages, saved],
    }));
  }

  async function handleSeedStarterRoadmap() {
    if (!user?.id) return;
    const created = await seedStarterRoadmapForStage(user.id, stage);
    setWorkspace((prev) => ({ ...prev, roadmaps: [created, ...prev.roadmaps] }));
    setActiveTab('roadmap');
    showToast(`Starter roadmap added for ${stage}`);
  }

  async function handleCreateCustomAIRoadmap(targetCareer: string, focusNote?: string) {
    if (!user?.id) return;
    const aiData = await apiRequest<{
      title: string;
      summary: string;
      steps: Array<{
        step_order: number;
        title: string;
        description: string;
        category: string;
        target_date?: string | null;
        official_url?: string | null;
      }>;
    }>('/api/career/roadmap', {
      method: 'POST',
      body: {
        educationStage: stage,
        targetCareer,
        preferredState: workspace.profile.preferred_state,
        focusNote,
      },
    });

    const created = await createCareerRoadmap(user.id, {
      title: aiData.title,
      education_stage: stage,
      target_career: targetCareer,
      summary: aiData.summary,
      steps: aiData.steps,
    });
    setWorkspace((prev) => ({ ...prev, roadmaps: [created, ...prev.roadmaps] }));
    setActiveTab('roadmap');
    showToast(`Created custom AI roadmap: ${created.title}`);
  }

  async function handleToggleStep(roadmapId: string, stepId: string, isCompleted: boolean) {
    if (!user?.id) return;
    await toggleRoadmapStepCompletion(user.id, roadmapId, stepId, isCompleted);
    setWorkspace((prev) => ({
      ...prev,
      roadmaps: prev.roadmaps.map((r) =>
        r.id === roadmapId
          ? {
              ...r,
              steps: r.steps.map((s) => (s.id === stepId ? { ...s, is_completed: isCompleted } : s)),
            }
          : r
      ),
    }));
  }

  async function handleAddCustomStep(
    roadmapId: string,
    step: { title: string; description: string; category: string }
  ) {
    if (!user?.id) return;
    const createdStep = await addCustomRoadmapStep(user.id, roadmapId, step);
    setWorkspace((prev) => ({
      ...prev,
      roadmaps: prev.roadmaps.map((r) =>
        r.id === roadmapId ? { ...r, steps: [...r.steps, createdStep] } : r
      ),
    }));
  }

  return (
    <AppShell title="Career Guidance & Education Planner">
      <div className="space-y-6">
        {/* Top Stage Selector & Status Header */}
        <div className="sv-kpi-hover rounded-3xl bg-gradient-to-br from-indigo-600 via-indigo-700 to-purple-700 p-6 sm:p-7 text-white shadow-lg">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-2 max-w-2xl">
              <div className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold">
                <Sparkles className="h-3.5 w-3.5" /> NEXORA STUDY AI Career Guidance &amp; Education Planner
              </div>
              <h1 className="font-display text-2xl sm:text-3xl font-bold">
                Plan Your Next Step With Clarity
              </h1>
              <p className="text-sm text-indigo-100">
                Select your current education stage below so we surface the exact streams, diplomas, B.Tech comparisons, entrance exams, scholarships, and verified colleges relevant to you.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setShowSavedDrawer(true)}
                className="inline-flex items-center gap-2 rounded-xl bg-white/15 hover:bg-white/25 px-4 py-2 text-xs font-semibold backdrop-blur transition"
              >
                <Bookmark className="h-4 w-4" /> Saved Items ({workspace.savedItems.length})
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('counsellor')}
                className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2 text-xs font-bold text-indigo-700 hover:bg-indigo-50 transition"
              >
                <Bot className="h-4 w-4" /> Ask AI Counsellor
              </button>
            </div>
          </div>

          <div className="mt-5 pt-5 border-t border-white/15">
            <p className="text-xs font-bold uppercase tracking-wider text-indigo-200 mb-2.5">
              2. Select Your Current Education Level:
            </p>
            <div className="flex flex-wrap gap-2">
              {CAREER_EDUCATION_STAGES.map((opt) => {
                const active = opt === stage;
                return (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => handleSelectStage(opt)}
                    className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                      active
                        ? 'bg-white text-indigo-700 shadow-sm'
                        : 'bg-white/10 text-white hover:bg-white/20'
                    }`}
                  >
                    {opt}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Optional Schema Migration Banner (never blocks UI) */}
        {workspace.schemaMigrationNeeded && (
          <div className="rounded-2xl border border-amber-200 dark:border-amber-900 bg-amber-50/70 dark:bg-amber-950/30 px-4 py-3 flex items-start gap-2.5 text-xs text-amber-900 dark:text-amber-200">
            <Database className="h-4 w-4 shrink-0 mt-0.5 text-amber-600" />
            <p>
              <strong>Cloud Sync Tip:</strong> Your saved career items and roadmaps are currently synced via your browser + core Nexora Study bookmarks. To enable the full dedicated Career Guidance Supabase tables, run{' '}
              <code>supabase/migrations/003_career_guidance_schema.sql</code> in your Supabase SQL Editor.
            </p>
          </div>
        )}

        {toastMsg && (
          <div className="rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 px-4 py-2.5 text-xs font-semibold text-emerald-800 dark:text-emerald-200">
            {toastMsg}
          </div>
        )}

        {/* 10 Dashboard Navigation Tabs */}
        <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-2.5">
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2">
            {SECTION_TABS.map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`sv-tile-hover flex items-center gap-2 rounded-xl px-3 py-2.5 text-left text-xs font-semibold transition ${
                    active
                      ? 'bg-indigo-600 text-white shadow-sm'
                      : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  <Icon className={`h-4 w-4 shrink-0 ${active ? 'text-white' : 'text-indigo-500'}`} />
                  <span className="truncate">
                    {tab.num}. {tab.label}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Loading indicator */}
        {loading ? (
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-12 flex items-center justify-center gap-2 text-sm text-slate-500">
            <Loader2 className="h-5 w-5 animate-spin text-indigo-500" /> Loading your Career Guidance workspace...
          </div>
        ) : (
          <>
            {/* TAB 1: EXPLORE CAREERS (Stage-Personalized Hub) */}
            {activeTab === 'explore' && (
              <div className="space-y-6">
                <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <span className="text-xs font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                        Personalized For Your Selected Stage
                      </span>
                      <h2 className="mt-1 font-display text-xl sm:text-2xl font-bold">{stage}</h2>
                      <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
                        {stageMeta[0]?.reason || 'Focused pathways, exams, and scholarships matched to your stage.'}
                      </p>
                    </div>
                    <span className="text-xs text-slate-500">Data Verified: {DATA_VERIFIED_DATE}</span>
                  </div>

                  <div className="grid gap-3 md:grid-cols-3">
                    <div className="sv-tile-hover rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 p-4">
                      <p className="text-xs font-bold uppercase text-indigo-600 dark:text-indigo-400">
                        Recommended Modules
                      </p>
                      <div className="mt-2.5 flex flex-col gap-2">
                        {stageMeta.map((rec) => (
                          <button
                            key={rec.tab}
                            type="button"
                            onClick={() => setActiveTab(rec.tab)}
                            className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 px-3 py-2 text-left text-xs hover:border-indigo-500"
                          >
                            <span className="font-semibold text-indigo-700 dark:text-indigo-300 block">
                              {rec.title} →
                            </span>
                            <span className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-1">
                              {rec.reason}
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="sv-tile-hover rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 p-4">
                      <p className="text-xs font-bold uppercase text-emerald-600 dark:text-emerald-400">
                        Relevant Entrance Exams ({stageRelevantExams.length})
                      </p>
                      <ul className="mt-2 space-y-1 text-xs text-slate-700 dark:text-slate-300">
                        {stageRelevantExams.slice(0, 4).map((ex) => (
                          <li key={ex.id} className="flex items-center justify-between">
                            <span className="font-medium">{ex.name}</span>
                            <span className="text-slate-500">{ex.examWindowTypical}</span>
                          </li>
                        ))}
                      </ul>
                      <button
                        type="button"
                        onClick={() => setActiveTab('exams')}
                        className="mt-2.5 text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline"
                      >
                        View all matching exams →
                      </button>
                    </div>

                    <div className="sv-tile-hover rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 p-4">
                      <p className="text-xs font-bold uppercase text-purple-600 dark:text-purple-400">
                        Eligible Scholarships ({stageRelevantScholarships.length})
                      </p>
                      <ul className="mt-2 space-y-1 text-xs text-slate-700 dark:text-slate-300">
                        {stageRelevantScholarships.slice(0, 3).map((sch) => (
                          <li key={sch.id} className="truncate font-medium">
                            • {sch.name}
                          </li>
                        ))}
                      </ul>
                      <button
                        type="button"
                        onClick={() => setActiveTab('scholarships')}
                        className="mt-2.5 text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline"
                      >
                        Run “Find Scholarships for Me” →
                      </button>
                    </div>
                  </div>
                </div>

                {/* Quick All-10 Modules Grid */}
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {[
                    {
                      tab: 'after-10th' as const,
                      title: 'After 10th Guidance',
                      desc: 'MPC, BiPC, CEC, HEC, Vocational Intermediate + Polytechnic Diploma + ITI comparison.',
                      badge: 'Streams & Trades',
                    },
                    {
                      tab: 'after-12th' as const,
                      title: 'After 12th Guidance',
                      desc: 'Engineering, MBBS/Healthcare, CA/B.Com/BBA, Law, Agriculture, Design & CUET degrees.',
                      badge: 'Undergraduate Degrees',
                    },
                    {
                      tab: 'diploma' as const,
                      title: 'Diploma Career Planner',
                      desc: 'AP POLYCET branches, AP/TS ECET 2nd-year B.Tech lateral entry, PSU/SSC JE & NATS jobs.',
                      badge: 'Polytechnic Tracks',
                    },
                    {
                      tab: 'btech' as const,
                      title: 'B.Tech Branch Comparison',
                      desc: 'Interactive side-by-side matrix for 10 engineering branches, govt/private roles & salaries.',
                      badge: 'Compare >=2 Branches',
                    },
                    {
                      tab: 'exams' as const,
                      title: 'Entrance Examination Guide',
                      desc: '15 verified exams: JEE, EAPCET, POLYCET, ECET, NEET, CUET, CLAT, BITSAT, VITEEE, NATA.',
                      badge: 'Countdowns & Alerts',
                    },
                    {
                      tab: 'scholarships' as const,
                      title: 'Scholarships & Financial Aid',
                      desc: 'Central NSP, AICTE Pragati/Saksham, AP Post-Matric RTF/MTF & custom eligibility matcher.',
                      badge: 'Financial Aid Matcher',
                    },
                    {
                      tab: 'colleges' as const,
                      title: 'College Finder',
                      desc: 'Search & compare govt, central & private colleges across AP, TS & India by budget & exam.',
                      badge: 'Side-by-Side Compare',
                    },
                    {
                      tab: 'counsellor' as const,
                      title: 'AI Career Counsellor',
                      desc: 'Unbiased 7-question career intake + live chat + one-click conversion into a personal roadmap.',
                      badge: 'AI Mentor',
                    },
                    {
                      tab: 'roadmap' as const,
                      title: 'My Career Roadmap',
                      desc: 'Stage templates + AI custom milestone plans with progress bars, custom steps & reminders.',
                      badge: `${workspace.roadmaps.length} Saved Roadmaps`,
                    },
                  ].map((card) => (
                    <button
                      key={card.tab}
                      type="button"
                      onClick={() => setActiveTab(card.tab)}
                      className="sv-card-hover rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 text-left space-y-2 flex flex-col justify-between"
                    >
                      <div className="space-y-1.5">
                        <span className="inline-block rounded-lg bg-indigo-50 dark:bg-indigo-950/60 px-2.5 py-0.5 text-[11px] font-bold text-indigo-700 dark:text-indigo-300">
                          {card.badge}
                        </span>
                        <h3 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
                          {card.title}
                        </h3>
                        <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">{card.desc}</p>
                      </div>
                      <span className="pt-2 text-xs font-semibold text-indigo-600 dark:text-indigo-400">
                        Open Section →
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {activeTab === 'after-10th' && (
              <After10thSection
                educationStage={stage}
                savedItems={workspace.savedItems}
                onSaveItem={handleSaveItem}
                onNavigateTab={(t) => setActiveTab(t)}
              />
            )}

            {activeTab === 'after-12th' && (
              <After12thSection
                educationStage={stage}
                savedItems={workspace.savedItems}
                onSaveItem={handleSaveItem}
              />
            )}

            {activeTab === 'diploma' && (
              <DiplomaPlannerSection
                educationStage={stage}
                savedItems={workspace.savedItems}
                onSaveItem={handleSaveItem}
                onNavigateTab={(t) => setActiveTab(t)}
              />
            )}

            {activeTab === 'btech' && (
              <BTechBranchCompare savedItems={workspace.savedItems} onSaveItem={handleSaveItem} />
            )}

            {activeTab === 'exams' && (
              <EntranceExamsSection
                educationStage={stage}
                savedItems={workspace.savedItems}
                onSaveItem={handleSaveItem}
                onAddReminder={handleAddReminder}
              />
            )}

            {activeTab === 'scholarships' && (
              <ScholarshipsSection
                educationStage={stage}
                savedItems={workspace.savedItems}
                onSaveItem={handleSaveItem}
                onAddReminder={handleAddReminder}
              />
            )}

            {activeTab === 'colleges' && (
              <CollegeFinderSection
                educationStage={stage}
                savedItems={workspace.savedItems}
                onSaveItem={handleSaveItem}
              />
            )}

            {activeTab === 'counsellor' && (
              <AICounsellorSection
                educationStage={stage}
                messages={workspace.counsellorMessages}
                onAppendMessage={handleAppendMessage}
                onSaveItem={handleSaveItem}
                onCreateRoadmapFromGoal={handleCreateCustomAIRoadmap}
              />
            )}

            {activeTab === 'roadmap' && (
              <CareerRoadmapSection
                educationStage={stage}
                roadmaps={workspace.roadmaps}
                reminders={workspace.reminders}
                onSeedStarter={handleSeedStarterRoadmap}
                onCreateCustomAIRoadmap={handleCreateCustomAIRoadmap}
                onToggleStep={handleToggleStep}
                onAddCustomStep={handleAddCustomStep}
                onDismissReminder={handleDismissReminder}
              />
            )}
          </>
        )}
      </div>

      {/* Saved Career Bookmarks Drawer */}
      {showSavedDrawer && (
        <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/50 backdrop-blur-xs">
          <div className="h-full w-full max-w-md bg-white dark:bg-slate-900 border-l border-slate-200 dark:border-slate-800 p-5 overflow-y-auto space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
              <div>
                <h2 className="font-display text-lg font-bold">Saved Career Bookmarks</h2>
                <p className="text-xs text-slate-500">Track status for saved courses, exams, scholarships &amp; colleges</p>
              </div>
              <button
                type="button"
                onClick={() => setShowSavedDrawer(false)}
                className="rounded-lg p-1.5 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {workspace.savedItems.length === 0 ? (
              <p className="text-sm text-slate-500 py-8 text-center">
                No saved career items yet. Click the bookmark button on any course, exam, scholarship, branch, or college.
              </p>
            ) : (
              <div className="space-y-3">
                {workspace.savedItems.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 p-3.5 text-xs space-y-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="rounded bg-indigo-100 dark:bg-indigo-950 px-1.5 py-0.5 text-[10px] font-bold uppercase text-indigo-700 dark:text-indigo-300">
                          {item.item_type}
                        </span>
                        <p className="mt-1 font-bold text-sm text-slate-900 dark:text-slate-100">{item.title}</p>
                        {item.subtitle && <p className="text-slate-500">{item.subtitle}</p>}
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRemoveSaved(item.id)}
                        className="text-slate-400 hover:text-rose-500"
                        title="Remove bookmark"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-1">
                      <select
                        value={item.application_status}
                        onChange={(e) =>
                          handleStatusChange(item.id, e.target.value as SavedCareerItem['application_status'])
                        }
                        className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1 text-xs font-semibold"
                      >
                        <option value="saved">Saved</option>
                        <option value="preparing">Preparing</option>
                        <option value="applied">Applied</option>
                        <option value="awarded">Awarded / Admitted</option>
                      </select>

                      {item.official_url && (
                        <a
                          href={item.official_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 font-semibold text-indigo-600 dark:text-indigo-400 hover:underline"
                        >
                          Portal <ExternalLink className="h-3 w-3" />
                        </a>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </AppShell>
  );
}
