import { useMemo, useState } from 'react';
import {
  Award,
  BellPlus,
  Bookmark,
  BookmarkCheck,
  Building,
  CalendarClock,
  Check,
  CheckCircle2,
  ExternalLink,
  FileText,
  Filter,
  Info,
  Search,
  Sparkles,
} from 'lucide-react';
import {
  DATA_VERIFIED_DATE,
  ENTRANCE_EXAMS,
  SCHOLARSHIPS,
  VERIFIED_COLLEGES,
} from '../../data/careerData';
import {
  calculateDaysRemaining,
  matchScholarshipsPreliminary,
  type ScholarshipMatchResult,
} from '../../lib/careerStorage';
import type {
  CareerDeadlineReminder,
  CareerEducationStage,
  SavedCareerItem,
} from '../../types/career';

interface HubActionProps {
  educationStage: CareerEducationStage;
  savedItems: SavedCareerItem[];
  onSaveItem: (item: Omit<SavedCareerItem, 'id' | 'created_at'>) => Promise<void>;
  onAddReminder: (reminder: Omit<CareerDeadlineReminder, 'id'>) => Promise<void>;
}

export function EntranceExamsSection({
  educationStage,
  savedItems,
  onSaveItem,
  onAddReminder,
}: HubActionProps) {
  const [categoryFilter, setCategoryFilter] = useState<string>('All');
  const [onlyMyStage, setOnlyMyStage] = useState<boolean>(false);
  const [search, setSearch] = useState('');
  const [reminderTargetId, setReminderTargetId] = useState<string | null>(null);
  const [reminderDate, setReminderDate] = useState<string>(() => {
    const d = new Date();
    d.setDate(d.getDate() + 14);
    return d.toISOString().slice(0, 10);
  });
  const [reminderSavedBanner, setReminderSavedBanner] = useState<string | null>(null);

  const categories = ['All', 'Engineering', 'Polytechnic', 'Medical', 'General & Central Universities', 'Law', 'Architecture & Design'];

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return ENTRANCE_EXAMS.filter((exam) => {
      if (categoryFilter !== 'All' && exam.category !== categoryFilter) return false;
      if (onlyMyStage && !exam.targetStages.includes(educationStage)) return false;
      if (
        q &&
        !exam.name.toLowerCase().includes(q) &&
        !exam.fullName.toLowerCase().includes(q) &&
        !exam.purpose.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [categoryFilter, onlyMyStage, educationStage, search]);

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 dark:bg-indigo-950/60 px-3 py-1 text-xs font-semibold text-indigo-700 dark:text-indigo-300">
              <FileText className="h-3.5 w-3.5" /> Entrance Examination Guide ({ENTRANCE_EXAMS.length} Verified Exams)
            </span>
            <h2 className="mt-2 font-display text-xl sm:text-2xl font-bold">
              National, AP/TS State &amp; University Entrance Exams
            </h2>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              Complete eligibility, age limit, exam pattern, syllabus summary, counselling authorities, previous paper portals, and custom deadline reminders.
            </p>
          </div>
          <div className="flex flex-col sm:items-end gap-2">
            <div className="relative w-full sm:w-64">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search exam (e.g. EAPCET, NEET)..."
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 pl-9 pr-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>
            <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-600 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={onlyMyStage}
                onChange={(e) => setOnlyMyStage(e.target.checked)}
                className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
              />
              Show only exams relevant to {educationStage}
            </label>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategoryFilter(cat)}
              className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                categoryFilter === cat
                  ? 'bg-indigo-600 text-white'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        {reminderSavedBanner && (
          <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 px-4 py-2.5 text-xs font-medium text-emerald-800 dark:text-emerald-200">
            {reminderSavedBanner}
          </div>
        )}
      </div>

      <div className="space-y-4">
        {filtered.map((exam) => {
          const daysLeft = calculateDaysRemaining(exam.upcomingDateIso);
          const isBookmarked = savedItems.some((s) => s.item_type === 'exam' && s.item_id === exam.id);
          return (
            <div
              key={exam.id}
              className="sv-card-hover rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-4"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-lg bg-indigo-100 dark:bg-indigo-950 px-2.5 py-0.5 text-xs font-bold text-indigo-700 dark:text-indigo-300">
                      {exam.category}
                    </span>
                    {daysLeft !== null && daysLeft >= 0 && (
                      <span className="inline-flex items-center gap-1 rounded-lg bg-amber-100 dark:bg-amber-950 px-2.5 py-0.5 text-xs font-bold text-amber-800 dark:text-amber-300">
                        <CalendarClock className="h-3.5 w-3.5" /> {daysLeft} days to exam window
                      </span>
                    )}
                    <span className="text-xs text-slate-500">Source: {exam.sourceName}</span>
                  </div>
                  <h3 className="mt-1.5 font-display text-lg sm:text-xl font-bold">
                    {exam.name} <span className="font-normal text-sm text-slate-500">— {exam.fullName}</span>
                  </h3>
                  <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">{exam.purpose}</p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      onSaveItem({
                        item_type: 'exam',
                        item_id: exam.id,
                        title: exam.name,
                        subtitle: `${exam.category} • Window: ${exam.examWindowTypical}`,
                        official_url: exam.officialUrl,
                        application_status: 'preparing',
                      })
                    }
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    {isBookmarked ? (
                      <>
                        <BookmarkCheck className="h-3.5 w-3.5 text-emerald-500" /> Saved
                      </>
                    ) : (
                      <>
                        <Bookmark className="h-3.5 w-3.5" /> Save Exam
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => setReminderTargetId(reminderTargetId === exam.id ? null : exam.id)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 dark:border-indigo-800 bg-indigo-50/70 dark:bg-indigo-950/40 px-3 py-1.5 text-xs font-semibold text-indigo-700 dark:text-indigo-300"
                  >
                    <BellPlus className="h-3.5 w-3.5" /> Set Reminder
                  </button>
                  <a
                    href={exam.officialUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded-xl bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700"
                  >
                    Official Portal <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                </div>
              </div>

              {reminderTargetId === exam.id && (
                <div className="rounded-xl border border-indigo-200 dark:border-indigo-800 bg-indigo-50/60 dark:bg-indigo-950/30 p-3 flex flex-wrap items-center gap-3">
                  <span className="text-xs font-semibold text-indigo-900 dark:text-indigo-200">
                    Choose Reminder Date for {exam.name}:
                  </span>
                  <input
                    type="date"
                    value={reminderDate}
                    onChange={(e) => setReminderDate(e.target.value)}
                    className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1 text-xs"
                  />
                  <button
                    type="button"
                    onClick={async () => {
                      await onAddReminder({
                        item_type: 'exam',
                        item_id: exam.id,
                        title: `${exam.name} Official Check & Prep`,
                        reminder_date: reminderDate,
                        official_url: exam.officialUrl,
                        notes: exam.applicationStartTypical,
                      });
                      setReminderTargetId(null);
                      setReminderSavedBanner(`Reminder scheduled for ${exam.name} on ${reminderDate} (saved to Career Reminders & Notifications).`);
                    }}
                    className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700"
                  >
                    Save Reminder
                  </button>
                </div>
              )}

              <div className="grid gap-3 md:grid-cols-3 text-xs">
                <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 p-3.5 space-y-1">
                  <p className="font-bold text-slate-700 dark:text-slate-200">Eligibility &amp; Age Criteria</p>
                  <p className="text-slate-600 dark:text-slate-300">{exam.eligibilityCriteria}</p>
                  <p className="text-slate-500">
                    <strong>Subjects:</strong> {exam.requiredSubjects.join(', ')}
                  </p>
                  <p className="text-slate-500">
                    <strong>Age:</strong> {exam.ageCriteria}
                  </p>
                </div>

                <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 p-3.5 space-y-1">
                  <p className="font-bold text-slate-700 dark:text-slate-200">Typical Schedule &amp; Fees</p>
                  <p className="text-slate-600 dark:text-slate-300">
                    <strong>Form Opens:</strong> {exam.applicationStartTypical}
                  </p>
                  <p className="text-slate-600 dark:text-slate-300">
                    <strong>Form Closes:</strong> {exam.applicationCloseTypical}
                  </p>
                  <p className="text-slate-600 dark:text-slate-300">
                    <strong>Exam Window:</strong> {exam.examWindowTypical}
                  </p>
                  <p className="text-slate-500">
                    <strong>Fee Reference:</strong> {exam.applicationFee}
                  </p>
                  <p className="text-[11px] text-amber-700 dark:text-amber-400 pt-0.5">{exam.dateStatusNote}</p>
                </div>

                <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 p-3.5 space-y-1">
                  <p className="font-bold text-slate-700 dark:text-slate-200">Pattern, Syllabus &amp; Counselling</p>
                  <p className="text-slate-600 dark:text-slate-300">{exam.examPattern}</p>
                  <p className="text-slate-500">
                    <strong>Syllabus:</strong> {exam.syllabusSummary}
                  </p>
                  <p className="text-slate-500">
                    <strong>Counselling:</strong> {exam.counsellingProcess}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs text-slate-500">
                <div className="flex flex-wrap items-center gap-2">
                  <span>Resources:</span>
                  {exam.preparationResources.map((res) => (
                    <a
                      key={res.label}
                      href={res.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-800 px-2.5 py-1 font-medium text-indigo-600 dark:text-indigo-400 hover:underline"
                    >
                      {res.label} <ExternalLink className="h-3 w-3" />
                    </a>
                  ))}
                  <a
                    href={exam.previousPapersUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-800 px-2.5 py-1 font-medium text-emerald-700 dark:text-emerald-400 hover:underline"
                  >
                    Official Papers / Mock Portal <ExternalLink className="h-3 w-3" />
                  </a>
                </div>
                <span>Verified: {exam.lastVerified}</span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function ScholarshipsSection({
  educationStage,
  savedItems,
  onSaveItem,
  onAddReminder,
}: HubActionProps) {
  const [scopeFilter, setScopeFilter] = useState<'All' | 'National' | 'Andhra Pradesh' | 'Private / Foundation'>('All');
  const [showMatcher, setShowMatcher] = useState(true);

  const [matchState, setMatchState] = useState('Andhra Pradesh');
  const [matchCategory, setMatchCategory] = useState('General');
  const [matchGender, setMatchGender] = useState('Male');
  const [matchPwD, setMatchPwD] = useState(false);
  const [matchIncome, setMatchIncome] = useState(200000);
  const [matchPct, setMatchPct] = useState(78);
  const [matchCourse, setMatchCourse] = useState('');
  const [matchedResults, setMatchedResults] = useState<ScholarshipMatchResult[] | null>(null);
  const [reminderNotice, setReminderNotice] = useState<string | null>(null);

  const displayedList = useMemo(() => {
    if (scopeFilter === 'All') return SCHOLARSHIPS;
    return SCHOLARSHIPS.filter((s) => s.scope === scopeFilter);
  }, [scopeFilter]);

  function handleRunMatcher() {
    const res = matchScholarshipsPreliminary({
      stage: educationStage,
      state: matchState,
      category: matchCategory,
      gender: matchGender,
      isPwD: matchPwD,
      annualIncomeInr: Number(matchIncome) || 0,
      percentage: Number(matchPct) || 0,
      courseKeyword: matchCourse,
    });
    setMatchedResults(res);
  }

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 dark:bg-emerald-950/60 px-3 py-1 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
              <Award className="h-3.5 w-3.5" /> Scholarships &amp; Financial Aid ({SCHOLARSHIPS.length} Verified Schemes)
            </span>
            <h2 className="mt-2 font-display text-xl sm:text-2xl font-bold">
              Central (NSP), Andhra Pradesh RTF/MTF &amp; Foundation Scholarships
            </h2>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              Official portals verified against National Scholarship Portal (`scholarships.gov.in`) and Jnanabhumi (`jnanabhumi.ap.gov.in`) including Post Matric RTF &amp; MTF.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowMatcher((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
          >
            <Sparkles className="h-3.5 w-3.5" />
            {showMatcher ? 'Hide Eligibility Matcher' : 'Find Scholarships for Me'}
          </button>
        </div>

        {showMatcher && (
          <div className="rounded-2xl border border-emerald-200/80 dark:border-emerald-900 bg-emerald-50/50 dark:bg-emerald-950/20 p-4 sm:p-5 space-y-4">
            <div className="flex items-start gap-2 text-xs text-emerald-900 dark:text-emerald-200">
              <Info className="h-4 w-4 shrink-0 mt-0.5 text-emerald-600" />
              <p>
                <strong>Find Scholarships for Me (Preliminary Matcher):</strong> Enter your details below to shortlist potentially eligible schemes. Final selection &amp; disbursement always depends on current-year official rules and document verification.
              </p>
            </div>

            <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-6 text-xs">
              <label className="space-y-1">
                <span className="font-semibold text-slate-700 dark:text-slate-300">Home State</span>
                <select
                  value={matchState}
                  onChange={(e) => setMatchState(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-2"
                >
                  <option value="Andhra Pradesh">Andhra Pradesh</option>
                  <option value="Telangana">Telangana</option>
                  <option value="All India">Other State (Central NSP)</option>
                </select>
              </label>

              <label className="space-y-1">
                <span className="font-semibold text-slate-700 dark:text-slate-300">Social Category</span>
                <select
                  value={matchCategory}
                  onChange={(e) => setMatchCategory(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-2"
                >
                  <option value="General">General / OC</option>
                  <option value="OBC">OBC / BC</option>
                  <option value="EBC">EBC / Kapu / EWS</option>
                  <option value="SC">SC</option>
                  <option value="ST">ST</option>
                  <option value="Minority">Minority</option>
                </select>
              </label>

              <label className="space-y-1">
                <span className="font-semibold text-slate-700 dark:text-slate-300">Gender</span>
                <select
                  value={matchGender}
                  onChange={(e) => setMatchGender(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-2"
                >
                  <option value="Male">Male</option>
                  <option value="Female">Female</option>
                </select>
              </label>

              <label className="space-y-1">
                <span className="font-semibold text-slate-700 dark:text-slate-300">Annual Family Income (₹)</span>
                <input
                  type="number"
                  min={0}
                  step={25000}
                  value={matchIncome}
                  onChange={(e) => setMatchIncome(Number(e.target.value))}
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-2"
                />
              </label>

              <label className="space-y-1">
                <span className="font-semibold text-slate-700 dark:text-slate-300">Last Exam %</span>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={matchPct}
                  onChange={(e) => setMatchPct(Number(e.target.value))}
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-2"
                />
              </label>

              <label className="space-y-1">
                <span className="font-semibold text-slate-700 dark:text-slate-300">Target Stream / Course</span>
                <input
                  type="text"
                  value={matchCourse}
                  onChange={(e) => setMatchCourse(e.target.value)}
                  placeholder="e.g. Diploma, B.Tech"
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-2"
                />
              </label>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300">
                <input
                  type="checkbox"
                  checked={matchPwD}
                  onChange={(e) => setMatchPwD(e.target.checked)}
                  className="rounded border-slate-300 text-emerald-600"
                />
                Person with Benchmark Disability (PwD / Divyang 40%+)
              </label>

              <button
                type="button"
                onClick={handleRunMatcher}
                className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
              >
                Run Preliminary Match for {educationStage}
              </button>
            </div>

            {matchedResults !== null && (
              <div className="pt-2 border-t border-emerald-200/80 dark:border-emerald-900 space-y-2">
                <p className="text-xs font-bold text-emerald-900 dark:text-emerald-200">
                  Found {matchedResults.length} Preliminary Match{matchedResults.length === 1 ? '' : 'es'} for {educationStage}
                </p>
                {matchedResults.length === 0 ? (
                  <p className="text-xs text-slate-600 dark:text-slate-300">
                    No schemes matched every exact filter above — browse all National &amp; State scholarships below or clear the stream keyword filter.
                  </p>
                ) : (
                  <div className="grid gap-2.5 sm:grid-cols-2">
                    {matchedResults.map((m) => (
                      <div
                        key={m.scholarship.id}
                        className="rounded-xl border border-emerald-200 dark:border-emerald-800 bg-white dark:bg-slate-900 p-3 text-xs space-y-1.5"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <p className="font-bold text-slate-900 dark:text-slate-100">{m.scholarship.name}</p>
                          <span className="shrink-0 rounded-md bg-emerald-100 dark:bg-emerald-950 px-2 py-0.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
                            {m.matchStatus}
                          </span>
                        </div>
                        <p className="text-emerald-700 dark:text-emerald-400 font-semibold">
                          Benefit: {m.scholarship.benefitAmount}
                        </p>
                        <p className="text-slate-600 dark:text-slate-400">
                          {m.matchReasons.join(' • ')}
                        </p>
                        <a
                          href={m.scholarship.officialUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 font-semibold text-indigo-600 dark:text-indigo-400 hover:underline"
                        >
                          Verify on {m.scholarship.sourceName} <ExternalLink className="h-3 w-3" />
                        </a>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-2">
            {(['All', 'National', 'Andhra Pradesh', 'Private / Foundation'] as const).map((sc) => (
              <button
                key={sc}
                type="button"
                onClick={() => setScopeFilter(sc)}
                className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold transition ${
                  scopeFilter === sc
                    ? 'bg-indigo-600 text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                }`}
              >
                {sc}
              </button>
            ))}
          </div>
          {reminderNotice && <span className="text-xs font-semibold text-emerald-600">{reminderNotice}</span>}
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {displayedList.map((sch) => {
          const isSavedSch = savedItems.some((s) => s.item_type === 'scholarship' && s.item_id === sch.id);
          return (
            <div
              key={sch.id}
              className="sv-card-hover rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="rounded-lg bg-emerald-100 dark:bg-emerald-950 px-2.5 py-0.5 text-xs font-bold text-emerald-700 dark:text-emerald-300">
                      {sch.scope}
                    </span>
                    <span className="text-xs text-slate-500">{sch.provider}</span>
                  </div>
                  <h3 className="mt-1.5 font-display text-base sm:text-lg font-bold">{sch.name}</h3>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    onSaveItem({
                      item_type: 'scholarship',
                      item_id: sch.id,
                      title: sch.name,
                      subtitle: `${sch.benefitAmount} • Income: ${sch.incomeLimitLabel}`,
                      official_url: sch.officialUrl,
                      application_status: 'saved',
                    })
                  }
                  className="rounded-xl border border-slate-200 dark:border-slate-700 p-2 hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  {isSavedSch ? (
                    <BookmarkCheck className="h-4 w-4 text-emerald-500" />
                  ) : (
                    <Bookmark className="h-4 w-4 text-slate-500" />
                  )}
                </button>
              </div>

              <div className="rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 px-3.5 py-2 text-xs">
                <span className="font-bold text-emerald-800 dark:text-emerald-200">Benefit: </span>
                <span className="text-emerald-900 dark:text-emerald-100">{sch.benefitAmount}</span>
              </div>

              <div className="text-xs space-y-1.5 text-slate-600 dark:text-slate-300">
                <p>
                  <strong>Eligibility:</strong> {sch.eligibilityCriteria}
                </p>
                <p>
                  <strong>Required Marks:</strong> {sch.requiredMarks} • <strong>Income Limit:</strong>{' '}
                  {sch.incomeLimitLabel}
                </p>
                <p>
                  <strong>Typical Window:</strong> {sch.applicationOpeningTypical} – {sch.lastDateTypical} ({sch.deadlineStatus})
                </p>
                <p>
                  <strong>Required Documents:</strong> {sch.requiredDocuments.join(', ')}
                </p>
                <p>
                  <strong>Renewal Rule:</strong> {sch.renewalProcess}
                </p>
              </div>

              <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs">
                <button
                  type="button"
                  onClick={async () => {
                    const nextMonth = new Date();
                    nextMonth.setDate(nextMonth.getDate() + 10);
                    await onAddReminder({
                      item_type: 'scholarship',
                      item_id: sch.id,
                      title: `Check ${sch.name} Portal`,
                      reminder_date: nextMonth.toISOString().slice(0, 10),
                      official_url: sch.officialUrl,
                      notes: sch.deadlineStatus,
                    });
                    setReminderNotice(`Added portal check reminder for ${sch.name}.`);
                  }}
                  className="inline-flex items-center gap-1 font-semibold text-indigo-600 dark:text-indigo-400 hover:underline"
                >
                  <BellPlus className="h-3.5 w-3.5" /> Add Portal Alert
                </button>
                <a
                  href={sch.officialUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 rounded-xl bg-indigo-600 px-3 py-1.5 font-semibold text-white hover:bg-indigo-700"
                >
                  Apply / Check ({sch.sourceName}) <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function CollegeFinderSection({ savedItems, onSaveItem }: Omit<HubActionProps, 'onAddReminder'>) {
  const [stateFilter, setStateFilter] = useState('All');
  const [typeFilter, setTypeFilter] = useState('All');
  const [courseFilter, setCourseFilter] = useState('All');
  const [examFilter, setExamFilter] = useState('All');
  const [maxBudget, setMaxBudget] = useState<number>(500000);
  const [searchCityOrName, setSearchCityOrName] = useState('');
  const [compareIds, setCompareIds] = useState<string[]>([]);

  const states = useMemo(() => ['All', ...Array.from(new Set(VERIFIED_COLLEGES.map((c) => c.state)))], []);

  const filteredColleges = useMemo(() => {
    const q = searchCityOrName.trim().toLowerCase();
    return VERIFIED_COLLEGES.filter((col) => {
      if (stateFilter !== 'All' && col.state !== stateFilter) return false;
      if (typeFilter !== 'All' && col.collegeType !== typeFilter) return false;
      if (
        courseFilter !== 'All' &&
        !col.coursesOffered.some((cr) => cr.toLowerCase().includes(courseFilter.toLowerCase()))
      ) {
        return false;
      }
      if (
        examFilter !== 'All' &&
        !col.acceptedExams.some((ex) => ex.toLowerCase().includes(examFilter.toLowerCase()))
      ) {
        return false;
      }
      if (col.annualFeeInrEstimate > maxBudget) return false;
      if (
        q &&
        !col.name.toLowerCase().includes(q) &&
        !col.city.toLowerCase().includes(q) &&
        !col.district.toLowerCase().includes(q) &&
        !col.branches.some((b) => b.toLowerCase().includes(q))
      ) {
        return false;
      }
      return true;
    });
  }, [stateFilter, typeFilter, courseFilter, examFilter, maxBudget, searchCityOrName]);

  const compareColleges = useMemo(
    () => VERIFIED_COLLEGES.filter((c) => compareIds.includes(c.id)),
    [compareIds]
  );

  function toggleCollegeCompare(id: string) {
    setCompareIds((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= 3) return [...prev.slice(1), id];
      return [...prev, id];
    });
  }

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 dark:bg-indigo-950/60 px-3 py-1 text-xs font-semibold text-indigo-700 dark:text-indigo-300">
              <Building className="h-3.5 w-3.5" /> Verified College &amp; Polytechnic Finder
            </span>
            <h2 className="mt-2 font-display text-xl sm:text-2xl font-bold">
              Search &amp; Compare Official Colleges Across India, AP &amp; TS
            </h2>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              Filter by state, district/city, Govt vs Private, course, accepted exam, and annual tuition budget. Select up to 3 colleges to compare side by side.
            </p>
          </div>
          <span className="text-xs text-slate-500">NIRF / AICTE / Official University Sites ({DATA_VERIFIED_DATE})</span>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6 text-xs">
          <label className="space-y-1">
            <span className="font-semibold flex items-center gap-1">
              <Filter className="h-3 w-3" /> State
            </span>
            <select
              value={stateFilter}
              onChange={(e) => setStateFilter(e.target.value)}
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-2"
            >
              {states.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1">
            <span className="font-semibold">College Type</span>
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-2"
            >
              <option value="All">All Types</option>
              <option value="Central / Autonomous">Central / Autonomous (IIT/NIT/AIIMS)</option>
              <option value="Government">State Government</option>
              <option value="Private">Private / Deemed</option>
            </select>
          </label>

          <label className="space-y-1">
            <span className="font-semibold">Course</span>
            <select
              value={courseFilter}
              onChange={(e) => setCourseFilter(e.target.value)}
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-2"
            >
              <option value="All">All Courses</option>
              <option value="B.Tech">B.Tech / B.E.</option>
              <option value="Diploma">Polytechnic Diploma</option>
              <option value="MBBS">MBBS / Healthcare</option>
              <option value="LLB">Law (BA LLB)</option>
              <option value="B.Sc">Degree (B.Sc / B.Com / BBA)</option>
            </select>
          </label>

          <label className="space-y-1">
            <span className="font-semibold">Accepted Exam</span>
            <select
              value={examFilter}
              onChange={(e) => setExamFilter(e.target.value)}
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-2"
            >
              <option value="All">All Exams</option>
              <option value="EAPCET">AP / TS EAPCET</option>
              <option value="JEE">JEE Main / Adv</option>
              <option value="POLYCET">AP POLYCET</option>
              <option value="NEET">NEET UG</option>
              <option value="CLAT">CLAT</option>
              <option value="BITSAT">BITSAT</option>
              <option value="COMEDK">COMEDK</option>
            </select>
          </label>

          <label className="space-y-1">
            <span className="font-semibold">Max Annual Fee: ₹{maxBudget.toLocaleString('en-IN')}</span>
            <select
              value={maxBudget}
              onChange={(e) => setMaxBudget(Number(e.target.value))}
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-2"
            >
              <option value={25000}>Up to ₹25,000 / yr</option>
              <option value={75000}>Up to ₹75,000 / yr</option>
              <option value={150000}>Up to ₹1,50,000 / yr</option>
              <option value={300000}>Up to ₹3,00,000 / yr</option>
              <option value={600000}>All Budgets (up to ₹6L+)</option>
            </select>
          </label>

          <label className="space-y-1">
            <span className="font-semibold">District / City / Branch</span>
            <input
              type="text"
              value={searchCityOrName}
              onChange={(e) => setSearchCityOrName(e.target.value)}
              placeholder="Tirupati, CSE, Warangal..."
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-2"
            />
          </label>
        </div>
      </div>

      {compareColleges.length >= 2 && (
        <div className="rounded-2xl border border-indigo-200/80 dark:border-indigo-900 bg-white dark:bg-slate-900 p-5 overflow-x-auto">
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-display text-base font-bold">
              Side-by-Side College Comparison ({compareColleges.length} selected)
            </h3>
            <button
              type="button"
              onClick={() => setCompareIds([])}
              className="text-xs font-semibold text-rose-600 hover:underline"
            >
              Clear Comparison
            </button>
          </div>
          <table className="w-full min-w-[650px] text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-700">
                <th className="py-2 pr-3 text-slate-500 uppercase">Attribute</th>
                {compareColleges.map((c) => (
                  <th key={c.id} className="py-2 px-3 font-bold text-indigo-600 dark:text-indigo-400">
                    {c.name}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-slate-700 dark:text-slate-300">
              <tr>
                <td className="py-2 pr-3 font-semibold">Location &amp; Type</td>
                {compareColleges.map((c) => (
                  <td key={c.id} className="py-2 px-3">
                    {c.city}, {c.state} ({c.collegeType})
                  </td>
                ))}
              </tr>
              <tr>
                <td className="py-2 pr-3 font-semibold">Accepted Exams</td>
                {compareColleges.map((c) => (
                  <td key={c.id} className="py-2 px-3">
                    {c.acceptedExams.join(', ')}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="py-2 pr-3 font-semibold">Fee Structure</td>
                {compareColleges.map((c) => (
                  <td key={c.id} className="py-2 px-3">
                    {c.feeStructure}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="py-2 pr-3 font-semibold">Hostel</td>
                {compareColleges.map((c) => (
                  <td key={c.id} className="py-2 px-3">
                    {c.hostelFacilities}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="py-2 pr-3 font-semibold">Placement / Outcome Reference</td>
                {compareColleges.map((c) => (
                  <td key={c.id} className="py-2 px-3">
                    {c.placementStats}
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      )}

      <div className="grid gap-4 md:grid-cols-2">
        {filteredColleges.map((col) => {
          const isCompared = compareIds.includes(col.id);
          const isSavedCol = savedItems.some((s) => s.item_type === 'college' && s.item_id === col.id);
          return (
            <div
              key={col.id}
              className="sv-card-hover rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3 flex flex-col justify-between"
            >
              <div className="space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="rounded-lg bg-indigo-100 dark:bg-indigo-950 px-2 py-0.5 text-[11px] font-bold text-indigo-700 dark:text-indigo-300">
                        {col.collegeType}
                      </span>
                      <span className="text-xs text-slate-500">
                        {col.city}, {col.district}, {col.state}
                      </span>
                    </div>
                    <h3 className="mt-1 font-display text-base sm:text-lg font-bold">{col.name}</h3>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => toggleCollegeCompare(col.id)}
                      className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold border ${
                        isCompared
                          ? 'border-indigo-600 bg-indigo-600 text-white'
                          : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {isCompared && <Check className="h-3 w-3" />}
                      {isCompared ? 'Comparing' : 'Compare'}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onSaveItem({
                          item_type: 'college',
                          item_id: col.id,
                          title: col.name,
                          subtitle: `${col.city}, ${col.state} • ${col.feeStructure}`,
                          official_url: col.officialUrl,
                          application_status: 'saved',
                        })
                      }
                      className="rounded-lg border border-slate-200 dark:border-slate-700 p-1.5 hover:bg-slate-50 dark:hover:bg-slate-800"
                    >
                      {isSavedCol ? (
                        <BookmarkCheck className="h-4 w-4 text-emerald-500" />
                      ) : (
                        <Bookmark className="h-4 w-4 text-slate-500" />
                      )}
                    </button>
                  </div>
                </div>

                <div className="text-xs space-y-1 text-slate-600 dark:text-slate-300">
                  <p>
                    <strong>Courses:</strong> {col.coursesOffered.join(', ')}
                  </p>
                  <p>
                    <strong>Branches:</strong> {col.branches.join(', ')}
                  </p>
                  <p>
                    <strong>Accepted Exams &amp; Cutoff Note:</strong> {col.acceptedExams.join(', ')} — {col.cutoffNote}
                  </p>
                  <p>
                    <strong>Fees:</strong> {col.feeStructure}
                  </p>
                  <p>
                    <strong>Hostel &amp; Accreditation:</strong> {col.hostelFacilities} • {col.accreditation}
                  </p>
                  <p className="flex items-start gap-1 text-emerald-700 dark:text-emerald-400">
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                    <span>{col.placementStats}</span>
                  </p>
                </div>
              </div>

              <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500">
                <span>Source: {col.sourceName}</span>
                <a
                  href={col.officialUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-semibold text-indigo-600 dark:text-indigo-400 hover:underline"
                >
                  Official College Site <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
