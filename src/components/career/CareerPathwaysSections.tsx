import { useMemo, useState } from 'react';
import {
  Bookmark,
  BookmarkCheck,
  BookOpen,
  Briefcase,
  Building2,
  CheckCircle2,
  Compass,
  ExternalLink,
  GraduationCap,
  Search,
  Wrench,
} from 'lucide-react';
import {
  AFTER_12TH_COURSES,
  DATA_VERIFIED_DATE,
  DIPLOMA_BRANCHES,
  INTERMEDIATE_STREAMS,
  ITI_TRADES,
} from '../../data/careerData';
import type { CareerEducationStage, SavedCareerItem } from '../../types/career';

interface CommonSectionProps {
  educationStage: CareerEducationStage;
  savedItems: SavedCareerItem[];
  onSaveItem: (item: Omit<SavedCareerItem, 'id' | 'created_at'>) => Promise<void>;
  onNavigateTab?: (tab: 'exams' | 'btech' | 'colleges' | 'counsellor' | 'roadmap') => void;
}

function isSaved(savedItems: SavedCareerItem[], itemType: SavedCareerItem['item_type'], itemId: string): boolean {
  return savedItems.some((s) => s.item_type === itemType && s.item_id === itemId);
}

export function After10thSection({ savedItems, onSaveItem, onNavigateTab }: CommonSectionProps) {
  const [subTab, setSubTab] = useState<'intermediate' | 'diploma' | 'iti' | 'compare'>('intermediate');
  const [selectedStreamId, setSelectedStreamId] = useState<string>(INTERMEDIATE_STREAMS[0].id);

  const selectedStream = useMemo(
    () => INTERMEDIATE_STREAMS.find((s) => s.id === selectedStreamId) || INTERMEDIATE_STREAMS[0],
    [selectedStreamId]
  );

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 dark:bg-indigo-950/60 px-3 py-1 text-xs font-semibold text-indigo-700 dark:text-indigo-300">
              <Compass className="h-3.5 w-3.5" /> After 10th Standard Complete Pathway Guide
            </span>
            <h2 className="mt-2 font-display text-xl sm:text-2xl font-bold text-slate-900 dark:text-slate-100">
              What Can You Study After Class 10?
            </h2>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              Compare Intermediate (11th &amp; 12th), 3-Year Polytechnic Diploma, and ITI / Vocational courses so you pick what truly matches your strengths — not peer pressure.
            </p>
          </div>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            Verified against BIEAP / SBTET AP / NCVET ({DATA_VERIFIED_DATE})
          </span>
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          {[
            { id: 'intermediate', label: 'A. Intermediate (MPC, BiPC, CEC, HEC, Vocational)' },
            { id: 'diploma', label: 'B. Polytechnic Diploma (AP POLYCET)' },
            { id: 'iti', label: 'C. ITI & Vocational Trades' },
            { id: 'compare', label: 'Compare Inter vs Diploma vs ITI' },
          ].map((btn) => (
            <button
              key={btn.id}
              type="button"
              onClick={() => setSubTab(btn.id as typeof subTab)}
              className={`rounded-xl px-3.5 py-2 text-xs sm:text-sm font-semibold transition ${
                subTab === btn.id
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              {btn.label}
            </button>
          ))}
        </div>
      </div>

      {subTab === 'intermediate' && (
        <div className="space-y-5">
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
            {INTERMEDIATE_STREAMS.map((stream) => {
              const active = stream.id === selectedStream.id;
              return (
                <button
                  key={stream.id}
                  type="button"
                  onClick={() => setSelectedStreamId(stream.id)}
                  className={`sv-tile-hover rounded-2xl border p-4 text-left transition ${
                    active
                      ? 'border-indigo-500 bg-indigo-50/70 dark:bg-indigo-950/40 ring-1 ring-indigo-500'
                      : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900'
                  }`}
                >
                  <p className="text-xs font-semibold uppercase tracking-wide text-indigo-600 dark:text-indigo-400">
                    {stream.category}
                  </p>
                  <p className="mt-1 font-display text-lg font-bold text-slate-900 dark:text-slate-100">
                    {stream.code}
                  </p>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 line-clamp-2">{stream.name}</p>
                </button>
              );
            })}
          </div>

          <div className="sv-card-hover rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <span className="rounded-lg bg-indigo-100 dark:bg-indigo-900/50 px-2.5 py-0.5 text-xs font-bold text-indigo-700 dark:text-indigo-300">
                    {selectedStream.code}
                  </span>
                  <span className="text-xs text-slate-500 dark:text-slate-400">
                    Duration: {selectedStream.duration}
                  </span>
                </div>
                <h3 className="mt-2 font-display text-xl font-bold text-slate-900 dark:text-slate-100">
                  {selectedStream.name}
                </h3>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    onSaveItem({
                      item_type: 'course',
                      item_id: selectedStream.id,
                      title: `${selectedStream.code} — ${selectedStream.name}`,
                      subtitle: `${selectedStream.duration} • Exams: ${selectedStream.entranceExams.slice(0, 3).join(', ')}`,
                      official_url: selectedStream.officialUrl,
                      application_status: 'saved',
                    })
                  }
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  {isSaved(savedItems, 'course', selectedStream.id) ? (
                    <>
                      <BookmarkCheck className="h-3.5 w-3.5 text-emerald-500" /> Saved
                    </>
                  ) : (
                    <>
                      <Bookmark className="h-3.5 w-3.5" /> Save Stream
                    </>
                  )}
                </button>
                <a
                  href={selectedStream.officialUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 rounded-xl bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700"
                >
                  {selectedStream.officialSourceName} <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </div>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 p-4 space-y-2">
                <p className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Subjects Included
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {selectedStream.subjectsIncluded.map((subj) => (
                    <span
                      key={subj}
                      className="rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 px-2.5 py-1 text-xs font-medium"
                    >
                      {subj}
                    </span>
                  ))}
                </div>
                <p className="pt-2 text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                  <strong>What you will learn:</strong> {selectedStream.whatStudentsLearn}
                </p>
              </div>

              <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 p-4 space-y-2">
                <p className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Skills Required &amp; Key Entrance Exams
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {selectedStream.skillsRequired.map((sk) => (
                    <span
                      key={sk}
                      className="rounded-lg bg-emerald-50 dark:bg-emerald-950/50 px-2.5 py-1 text-xs font-medium text-emerald-700 dark:text-emerald-300"
                    >
                      {sk}
                    </span>
                  ))}
                </div>
                <div className="pt-2">
                  <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">Entrance Exams:</p>
                  <p className="mt-0.5 text-sm text-slate-700 dark:text-slate-300">
                    {selectedStream.entranceExams.join(' • ')}
                  </p>
                </div>
              </div>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <div className="rounded-xl border border-slate-200/80 dark:border-slate-800 p-4">
                <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                  <GraduationCap className="h-4 w-4" /> Higher Education Options
                </p>
                <ul className="mt-2 space-y-1.5 text-sm text-slate-700 dark:text-slate-300">
                  {selectedStream.higherEducationOptions.map((opt) => (
                    <li key={opt} className="flex items-start gap-2">
                      <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-indigo-500" />
                      <span>{opt}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="rounded-xl border border-slate-200/80 dark:border-slate-800 p-4">
                <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                  <Briefcase className="h-4 w-4" /> Career &amp; Future Job Opportunities
                </p>
                <ul className="mt-2 space-y-1.5 text-sm text-slate-700 dark:text-slate-300">
                  {selectedStream.futureJobOpportunities.map((job) => (
                    <li key={job} className="flex items-start gap-2">
                      <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-500" />
                      <span>{job}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </div>
      )}

      {subTab === 'diploma' && (
        <div className="space-y-4">
          <div className="rounded-2xl border border-teal-200/80 dark:border-teal-900 bg-teal-50/70 dark:bg-teal-950/30 p-5">
            <h3 className="font-display text-lg font-bold text-teal-900 dark:text-teal-200">
              Polytechnic Diploma After 10th (AP POLYCET &amp; State CETs)
            </h3>
            <p className="mt-1 text-sm text-teal-800 dark:text-teal-300">
              <strong>Duration:</strong> 3 Years (Engineering/Tech) • <strong>Eligibility:</strong> Passed SSC / Class 10 with Mathematics •{' '}
              <strong>Lateral Entry:</strong> After Diploma, appear for AP/TS ECET to join directly into 2nd Year B.Tech/B.E.
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <a
                href="https://polycetap.nic.in/"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 rounded-xl bg-teal-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-700"
              >
                AP POLYCET Portal <ExternalLink className="h-3.5 w-3.5" />
              </a>
              <a
                href="https://sbtetap.gov.in/"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 rounded-xl border border-teal-300 dark:border-teal-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-semibold text-teal-800 dark:text-teal-300"
              >
                AP SBTET Portal <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            {DIPLOMA_BRANCHES.map((branch) => (
              <div
                key={branch.id}
                className="sv-card-hover rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h4 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
                      {branch.name}
                    </h4>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {branch.duration} • Exams: {branch.entranceExams.join(', ')}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      onSaveItem({
                        item_type: 'branch',
                        item_id: branch.id,
                        title: branch.name,
                        subtitle: `${branch.duration} Polytechnic Diploma`,
                        official_url: branch.officialUrl,
                        application_status: 'saved',
                      })
                    }
                    className="rounded-lg border border-slate-200 dark:border-slate-700 p-1.5 hover:bg-slate-50 dark:hover:bg-slate-800"
                    title="Save branch"
                  >
                    {isSaved(savedItems, 'branch', branch.id) ? (
                      <BookmarkCheck className="h-4 w-4 text-emerald-500" />
                    ) : (
                      <Bookmark className="h-4 w-4 text-slate-500" />
                    )}
                  </button>
                </div>
                <p className="text-sm text-slate-600 dark:text-slate-300">{branch.whatYouLearn}</p>
                <div className="text-xs space-y-1 text-slate-600 dark:text-slate-400">
                  <p>
                    <strong className="text-slate-800 dark:text-slate-200">Lateral Entry:</strong>{' '}
                    {branch.lateralEntryOption}
                  </p>
                  <p>
                    <strong className="text-slate-800 dark:text-slate-200">Govt Jobs:</strong>{' '}
                    {branch.govtSectorJobs.join(', ')}
                  </p>
                  <p>
                    <strong className="text-slate-800 dark:text-slate-200">Private Sector:</strong>{' '}
                    {branch.privateSectorJobs.join(', ')}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {subTab === 'iti' && (
        <div className="space-y-4">
          <div className="rounded-2xl border border-amber-200/80 dark:border-amber-900 bg-amber-50/70 dark:bg-amber-950/30 p-5">
            <h3 className="font-display text-lg font-bold text-amber-900 dark:text-amber-200">
              ITI &amp; NSQF Skill-Based Vocational Trades (NCVET / DGT)
            </h3>
            <p className="mt-1 text-sm text-amber-800 dark:text-amber-300">
              Ideal if you want hands-on workshop training, 1–2 year job-readiness, Railway/PSU Technician roles, or paid National Apprenticeship (NAPS). Verify official NCVT/SIDH portals before admission.
            </p>
            <a
              href="https://www.skillindiadigital.gov.in/"
              target="_blank"
              rel="noopener noreferrer"
              className="mt-3 inline-flex items-center gap-1 rounded-xl bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-700"
            >
              Skill India Digital Hub <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            {ITI_TRADES.map((trade) => (
              <div
                key={trade.id}
                className="sv-card-hover rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-2.5"
              >
                <div className="flex items-start justify-between">
                  <div>
                    <h4 className="font-display text-base font-bold">{trade.name}</h4>
                    <p className="text-xs text-slate-500">
                      Duration: {trade.duration} • Eligibility: {trade.eligibility}
                    </p>
                  </div>
                  <Wrench className="h-5 w-5 text-amber-500" />
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-300">
                  <strong>Core Skills:</strong> {trade.coreSkills.join(', ')}
                </p>
                <p className="text-xs text-slate-600 dark:text-slate-300">
                  <strong>Jobs:</strong> {trade.jobRoles.join(', ')}
                </p>
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  <strong>Higher / Apprenticeship Path:</strong> {trade.apprenticeshipPath}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      {subTab === 'compare' && (
        <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 overflow-x-auto">
          <h3 className="font-display text-lg font-bold mb-3">
            Intermediate vs Polytechnic Diploma vs ITI — Side-by-Side Comparison
          </h3>
          <table className="w-full min-w-[680px] text-left text-sm border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-700 text-xs uppercase text-slate-500">
                <th className="py-3 pr-4">Parameter</th>
                <th className="py-3 px-4">Intermediate (11th &amp; 12th)</th>
                <th className="py-3 px-4">Polytechnic Diploma</th>
                <th className="py-3 px-4">ITI / Vocational Trade</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-slate-700 dark:text-slate-300">
              <tr>
                <td className="py-3 pr-4 font-semibold">Duration</td>
                <td className="py-3 px-4">2 Years</td>
                <td className="py-3 px-4">3 Years</td>
                <td className="py-3 px-4">1 to 2 Years</td>
              </tr>
              <tr>
                <td className="py-3 pr-4 font-semibold">Primary Focus</td>
                <td className="py-3 px-4">Broad academic theory + competitive exam prep (JEE/NEET/CLAT/CA)</td>
                <td className="py-3 px-4">Applied engineering labs, practical projects &amp; industry readiness</td>
                <td className="py-3 px-4">Hands-on trade craftsmanship &amp; immediate technician skills</td>
              </tr>
              <tr>
                <td className="py-3 pr-4 font-semibold">Earliest Full-Time Job</td>
                <td className="py-3 px-4">Generally after Graduation (+3–4 yrs)</td>
                <td className="py-3 px-4">Immediately after 3 yrs (Junior Engineer / Tech Trainee)</td>
                <td className="py-3 px-4">Immediately after 1–2 yrs + Apprenticeship (Technician)</td>
              </tr>
              <tr>
                <td className="py-3 pr-4 font-semibold">B.Tech Eligibility</td>
                <td className="py-3 px-4">1st Year B.Tech via JEE / EAPCET (MPC)</td>
                <td className="py-3 px-4">Direct 2nd Year B.Tech via ECET Lateral Entry</td>
                <td className="py-3 px-4">Wait/bridge: first join Diploma 2nd year via lateral entry, then ECET</td>
              </tr>
              <tr>
                <td className="py-3 pr-4 font-semibold">Medical / MBBS / CA / UPSC</td>
                <td className="py-3 px-4">Eligible (BiPC for Medical; CEC/HEC for CA/Law/BA/UPSC)</td>
                <td className="py-3 px-4">Not directly for MBBS/NEET; focused on Engineering/Tech</td>
                <td className="py-3 px-4">Not eligible for Medical; focused on skilled trades</td>
              </tr>
            </tbody>
          </table>
          {onNavigateTab && (
            <div className="mt-4 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => onNavigateTab('counsellor')}
                className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
              >
                Still Confused? Ask AI Career Counsellor →
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export function After12thSection({ savedItems, onSaveItem }: CommonSectionProps) {
  const [categoryFilter, setCategoryFilter] = useState<'All' | 'Engineering' | 'Medical & Healthcare' | 'Degree & Professional'>('All');
  const [searchQuery, setSearchQuery] = useState('');

  const filtered = useMemo(() => {
    return AFTER_12TH_COURSES.filter((c) => {
      const catMatch = categoryFilter === 'All' || c.category === categoryFilter;
      const q = searchQuery.trim().toLowerCase();
      const searchMatch =
        !q ||
        c.name.toLowerCase().includes(q) ||
        c.careerOpportunities.some((o) => o.toLowerCase().includes(q)) ||
        c.entranceExams.some((e) => e.toLowerCase().includes(q));
      return catMatch && searchMatch;
    });
  }, [categoryFilter, searchQuery]);

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-purple-50 dark:bg-purple-950/60 px-3 py-1 text-xs font-semibold text-purple-700 dark:text-purple-300">
              <GraduationCap className="h-3.5 w-3.5" /> After 12th / Intermediate Guidance
            </span>
            <h2 className="mt-2 font-display text-xl sm:text-2xl font-bold">
              Degree &amp; Professional Course Options After Class 12
            </h2>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              Explore Engineering, Medical &amp; Healthcare, Commerce, Law, Management, Design, Agriculture, and Pure Science degrees with verified eligibility and admission pathways.
            </p>
          </div>
          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search course, exam, career..."
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 pl-9 pr-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          {(['All', 'Engineering', 'Medical & Healthcare', 'Degree & Professional'] as const).map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategoryFilter(cat)}
              className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                categoryFilter === cat
                  ? 'bg-indigo-600 text-white'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {filtered.map((course) => (
          <div
            key={course.id}
            className="sv-card-hover rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3 flex flex-col justify-between"
          >
            <div className="space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="inline-block rounded-lg bg-slate-100 dark:bg-slate-800 px-2.5 py-0.5 text-xs font-semibold text-indigo-600 dark:text-indigo-400">
                    {course.category} • {course.duration}
                  </span>
                  <h3 className="mt-1.5 font-display text-lg font-bold text-slate-900 dark:text-slate-100">
                    {course.name}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    onSaveItem({
                      item_type: 'course',
                      item_id: course.id,
                      title: course.name,
                      subtitle: `${course.duration} • ${course.entranceExams.slice(0, 2).join(', ')}`,
                      official_url: course.officialUrl,
                      application_status: 'saved',
                    })
                  }
                  className="rounded-xl border border-slate-200 dark:border-slate-700 p-2 hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  {isSaved(savedItems, 'course', course.id) ? (
                    <BookmarkCheck className="h-4 w-4 text-emerald-500" />
                  ) : (
                    <Bookmark className="h-4 w-4 text-slate-500" />
                  )}
                </button>
              </div>

              <div className="space-y-1.5 text-sm text-slate-600 dark:text-slate-300">
                <p>
                  <strong className="text-slate-800 dark:text-slate-200">Eligibility:</strong> {course.eligibility}
                </p>
                <p>
                  <strong className="text-slate-800 dark:text-slate-200">Admission Process:</strong>{' '}
                  {course.admissionProcess}
                </p>
                <p>
                  <strong className="text-slate-800 dark:text-slate-200">Entrance Exams:</strong>{' '}
                  {course.entranceExams.join(', ')}
                </p>
              </div>

              <div className="flex flex-wrap gap-1.5 pt-1">
                {course.careerOpportunities.map((job) => (
                  <span
                    key={job}
                    className="rounded-lg bg-indigo-50 dark:bg-indigo-950/50 px-2.5 py-1 text-xs font-medium text-indigo-700 dark:text-indigo-300"
                  >
                    {job}
                  </span>
                ))}
              </div>
            </div>

            <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500">
              <span>
                Source: {course.officialSourceName} ({course.lastVerified})
              </span>
              <a
                href={course.officialUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-semibold text-indigo-600 dark:text-indigo-400 hover:underline"
              >
                Official Portal <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function DiplomaPlannerSection({ savedItems, onSaveItem, onNavigateTab }: CommonSectionProps) {
  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-teal-50 dark:bg-teal-950/60 px-3 py-1 text-xs font-semibold text-teal-700 dark:text-teal-300">
          <Building2 className="h-3.5 w-3.5" /> Diploma Career Planner
        </span>
        <h2 className="mt-2 font-display text-xl sm:text-2xl font-bold">
          Your 3 Strategic Tracks After (or During) Polytechnic Diploma
        </h2>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Diploma holders have one of the most flexible technical careers in India: direct lateral entry into 2nd Year B.Tech, PSU/SSC Junior Engineer exams, or paid NATS apprenticeships &amp; core jobs.
        </p>

        <div className="mt-5 grid gap-4 md:grid-cols-3">
          <div className="sv-tile-hover rounded-2xl border border-indigo-200/80 dark:border-indigo-900 bg-indigo-50/50 dark:bg-indigo-950/20 p-4 space-y-2">
            <p className="font-display text-base font-bold text-indigo-900 dark:text-indigo-200">
              Track 1: B.Tech Lateral Entry (ECET)
            </p>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              Write AP ECET / TS ECET in your final diploma semester to join directly into 2nd Year B.Tech/B.E. You save 1 academic year compared to Diploma + full 4-year B.Tech.
            </p>
            {onNavigateTab && (
              <button
                type="button"
                onClick={() => onNavigateTab('btech')}
                className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline"
              >
                Compare B.Tech Branches →
              </button>
            )}
          </div>

          <div className="sv-tile-hover rounded-2xl border border-emerald-200/80 dark:border-emerald-900 bg-emerald-50/50 dark:bg-emerald-950/20 p-4 space-y-2">
            <p className="font-display text-base font-bold text-emerald-900 dark:text-emerald-200">
              Track 2: Govt &amp; PSU Junior Engineer
            </p>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              Target SSC JE, RRB JE (Railways), ISRO/DRDO Technical Assistant, AP/TS Transco/Discom Sub-Engineer, and State Irrigation/Panchayat Raj AE/Overseer posts.
            </p>
          </div>

          <div className="sv-tile-hover rounded-2xl border border-amber-200/80 dark:border-amber-900 bg-amber-50/50 dark:bg-amber-950/20 p-4 space-y-2">
            <p className="font-display text-base font-bold text-amber-900 dark:text-amber-200">
              Track 3: NATS Apprenticeship &amp; Private Core
            </p>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              Register on National Apprenticeship Training Scheme (NATS) for 1-year paid industrial training at BHEL, HAL, IOCL, NTPC, TATA, L&amp;T, Bosch, or Kia/Hyundai plants.
            </p>
            <a
              href="https://nats.education.gov.in/"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-xs font-semibold text-amber-700 dark:text-amber-300 hover:underline"
            >
              NATS Official Portal <ExternalLink className="h-3 w-3" />
            </a>
          </div>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {DIPLOMA_BRANCHES.map((branch) => (
          <div
            key={branch.id}
            className="sv-card-hover rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100">{branch.name}</h3>
                <p className="text-xs text-slate-500">
                  {branch.duration} • Source: {branch.officialSourceName}
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  onSaveItem({
                    item_type: 'branch',
                    item_id: branch.id,
                    title: branch.name,
                    subtitle: `${branch.duration} • Lateral entry: ${branch.lateralEntryOption}`,
                    official_url: branch.officialUrl,
                    application_status: 'saved',
                  })
                }
                className="rounded-xl border border-slate-200 dark:border-slate-700 p-2 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                {isSaved(savedItems, 'branch', branch.id) ? (
                  <BookmarkCheck className="h-4 w-4 text-emerald-500" />
                ) : (
                  <Bookmark className="h-4 w-4 text-slate-500" />
                )}
              </button>
            </div>
            <p className="text-sm text-slate-600 dark:text-slate-300">{branch.whatYouLearn}</p>
            <div className="grid gap-2 sm:grid-cols-2 text-xs">
              <div className="rounded-xl bg-slate-50 dark:bg-slate-800/70 p-3">
                <p className="font-semibold text-slate-700 dark:text-slate-200">Higher Education</p>
                <p className="mt-1 text-slate-600 dark:text-slate-400">
                  {branch.higherEducationOptions.join(' • ')}
                </p>
              </div>
              <div className="rounded-xl bg-slate-50 dark:bg-slate-800/70 p-3">
                <p className="font-semibold text-slate-700 dark:text-slate-200">Public &amp; Private Roles</p>
                <p className="mt-1 text-slate-600 dark:text-slate-400">
                  {[...branch.govtSectorJobs.slice(0, 2), ...branch.privateSectorJobs.slice(0, 2)].join(' • ')}
                </p>
              </div>
            </div>
          </div>
        ))}
      </div>

      <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-sm text-slate-600 dark:text-slate-300">
          <BookOpen className="h-4 w-4 text-indigo-500" />
          <span>Verify SBTET Diploma syllabus &amp; ECET eligibility rules directly on official portals.</span>
        </div>
        <a
          href="https://sbtetap.gov.in/"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
        >
          Visit AP SBTET <ExternalLink className="h-3.5 w-3.5" />
        </a>
      </div>
    </div>
  );
}
