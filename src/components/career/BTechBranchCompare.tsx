import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Bookmark,
  BookmarkCheck,
  Check,
  Cpu,
  ExternalLink,
  Layers,
} from 'lucide-react';
import { BTECH_BRANCHES, DATA_VERIFIED_DATE } from '../../data/careerData';
import type { SavedCareerItem } from '../../types/career';

interface BTechBranchCompareProps {
  savedItems: SavedCareerItem[];
  onSaveItem: (item: Omit<SavedCareerItem, 'id' | 'created_at'>) => Promise<void>;
}

export function BTechBranchCompare({ savedItems, onSaveItem }: BTechBranchCompareProps) {
  const [selectedCompareIds, setSelectedCompareIds] = useState<string[]>(['btech-cse', 'btech-ece', 'btech-mech']);
  const [activeDetailId, setActiveDetailId] = useState<string>('btech-cse');

  const compareBranches = useMemo(
    () => BTECH_BRANCHES.filter((b) => selectedCompareIds.includes(b.id)),
    [selectedCompareIds]
  );

  const activeDetail = useMemo(
    () => BTECH_BRANCHES.find((b) => b.id === activeDetailId) || BTECH_BRANCHES[0],
    [activeDetailId]
  );

  function toggleCompare(id: string) {
    setSelectedCompareIds((prev) => {
      if (prev.includes(id)) {
        if (prev.length <= 2) return prev; // keep at least 2 selected for comparison
        return prev.filter((item) => item !== id);
      }
      if (prev.length >= 4) {
        return [...prev.slice(1), id];
      }
      return [...prev, id];
    });
  }

  return (
    <div className="space-y-6">
      {/* Header + Honest Placement Disclaimer */}
      <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 dark:bg-indigo-950/60 px-3 py-1 text-xs font-semibold text-indigo-700 dark:text-indigo-300">
              <Cpu className="h-3.5 w-3.5" /> B.Tech &amp; Engineering Branch Comparison ({BTECH_BRANCHES.length} Branches)
            </span>
            <h2 className="mt-2 font-display text-xl sm:text-2xl font-bold">
              Compare Engineering Branches Side by Side
            </h2>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              Select 2 to 4 branches below to compare core subjects, govt vs private jobs, IT vs Non-IT paths, higher study options, and realistic salary ranges.
            </p>
          </div>
          <span className="text-xs text-slate-500">AICTE Model Curriculum Reference ({DATA_VERIFIED_DATE})</span>
        </div>

        <div className="rounded-xl border border-amber-200/80 dark:border-amber-900/70 bg-amber-50/70 dark:bg-amber-950/30 px-4 py-3 flex items-start gap-2.5 text-xs text-amber-900 dark:text-amber-200">
          <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
          <p>
            <strong>Honest Reality Check:</strong> No B.Tech branch guarantees a job or salary package. Entry compensation varies widely by college tier, city, technical depth, real projects, internships, and overall market hiring cycles. Choose a branch whose daily subjects you genuinely enjoy studying for 4 years.
          </p>
        </div>

        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
            Pick 2–4 Branches to Compare ({selectedCompareIds.length} selected)
          </p>
          <div className="flex flex-wrap gap-2">
            {BTECH_BRANCHES.map((branch) => {
              const checked = selectedCompareIds.includes(branch.id);
              return (
                <button
                  key={branch.id}
                  type="button"
                  onClick={() => toggleCompare(branch.id)}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold border transition ${
                    checked
                      ? 'border-indigo-600 bg-indigo-600 text-white shadow-sm'
                      : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700'
                  }`}
                >
                  {checked && <Check className="h-3.5 w-3.5" />}
                  {branch.shortName}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Side-by-Side Comparison Matrix */}
      <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 overflow-x-auto">
        <div className="flex items-center gap-2 mb-4">
          <Layers className="h-4 w-4 text-indigo-500" />
          <h3 className="font-display text-base font-bold">Interactive Side-by-Side Branch Matrix</h3>
        </div>
        <table className="w-full min-w-[780px] text-left text-xs sm:text-sm border-collapse">
          <thead>
            <tr className="border-b border-slate-200 dark:border-slate-700">
              <th className="py-3 pr-4 w-44 text-xs uppercase text-slate-500">Comparison Criteria</th>
              {compareBranches.map((b) => (
                <th key={b.id} className="py-3 px-4 font-display text-sm font-bold text-indigo-600 dark:text-indigo-400">
                  {b.shortName}
                  <div className="text-[11px] font-normal text-slate-500 dark:text-slate-400 mt-0.5">{b.fullName}</div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-slate-700 dark:text-slate-300 align-top">
            <tr>
              <td className="py-3 pr-4 font-semibold">Core Focus</td>
              {compareBranches.map((b) => (
                <td key={b.id} className="py-3 px-4 text-xs leading-relaxed">
                  {b.whatStudentsStudy}
                </td>
              ))}
            </tr>
            <tr>
              <td className="py-3 pr-4 font-semibold">Key Subjects</td>
              {compareBranches.map((b) => (
                <td key={b.id} className="py-3 px-4 text-xs">
                  {b.importantSubjects.join(' • ')}
                </td>
              ))}
            </tr>
            <tr>
              <td className="py-3 pr-4 font-semibold">Skills Required</td>
              {compareBranches.map((b) => (
                <td key={b.id} className="py-3 px-4 text-xs">
                  {b.requiredSkills.join(', ')}
                </td>
              ))}
            </tr>
            <tr>
              <td className="py-3 pr-4 font-semibold">Government &amp; PSU Roles</td>
              {compareBranches.map((b) => (
                <td key={b.id} className="py-3 px-4 text-xs">
                  {b.govtJobs.join(', ')}
                </td>
              ))}
            </tr>
            <tr>
              <td className="py-3 pr-4 font-semibold">Private Sector Roles</td>
              {compareBranches.map((b) => (
                <td key={b.id} className="py-3 px-4 text-xs">
                  {b.privateJobs.join(', ')}
                </td>
              ))}
            </tr>
            <tr>
              <td className="py-3 pr-4 font-semibold">IT vs Non-IT Scope</td>
              {compareBranches.map((b) => (
                <td key={b.id} className="py-3 px-4 text-xs space-y-1">
                  <p>
                    <strong>IT:</strong> {b.itOpportunities}
                  </p>
                  <p>
                    <strong>Non-IT:</strong> {b.nonItOpportunities}
                  </p>
                </td>
              ))}
            </tr>
            <tr>
              <td className="py-3 pr-4 font-semibold">Higher Education</td>
              {compareBranches.map((b) => (
                <td key={b.id} className="py-3 px-4 text-xs">
                  {b.higherEducationOptions.join(', ')}
                </td>
              ))}
            </tr>
            <tr>
              <td className="py-3 pr-4 font-semibold">Indicative Entry Salary (India)</td>
              {compareBranches.map((b) => (
                <td key={b.id} className="py-3 px-4 text-xs">
                  <span className="font-semibold text-emerald-700 dark:text-emerald-400">{b.typicalSalaryIndia}</span>
                  <div className="text-[11px] text-slate-500 mt-0.5">{b.salaryContextNote}</div>
                </td>
              ))}
            </tr>
            <tr>
              <td className="py-3 pr-4 font-semibold">Industry Outlook</td>
              {compareBranches.map((b) => (
                <td key={b.id} className="py-3 px-4 text-xs">
                  {b.futureIndustryDemand}
                </td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>

      {/* Individual Branch Deep-Dive Card */}
      <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-slate-500">Detailed Branch Explorer</p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {BTECH_BRANCHES.map((b) => (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => setActiveDetailId(b.id)}
                  className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                    activeDetail.id === b.id
                      ? 'bg-indigo-600 text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                  }`}
                >
                  {b.shortName}
                </button>
              ))}
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() =>
                onSaveItem({
                  item_type: 'branch',
                  item_id: activeDetail.id,
                  title: `${activeDetail.shortName} — ${activeDetail.fullName}`,
                  subtitle: activeDetail.typicalSalaryIndia,
                  official_url: activeDetail.officialUrl,
                  application_status: 'saved',
                })
              }
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              {savedItems.some((s) => s.item_type === 'branch' && s.item_id === activeDetail.id) ? (
                <>
                  <BookmarkCheck className="h-3.5 w-3.5 text-emerald-500" /> Saved
                </>
              ) : (
                <>
                  <Bookmark className="h-3.5 w-3.5" /> Save Branch
                </>
              )}
            </button>
            <a
              href={activeDetail.officialUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 rounded-xl bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700"
            >
              {activeDetail.officialSourceName} <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>
        </div>

        <div className="border-t border-slate-100 dark:border-slate-800 pt-4 grid gap-4 md:grid-cols-3 text-sm">
          <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 p-4 space-y-1.5">
            <p className="text-xs font-bold uppercase text-indigo-600 dark:text-indigo-400">
              Internships &amp; Practical Exposure
            </p>
            <ul className="list-disc pl-4 text-xs text-slate-600 dark:text-slate-300 space-y-1">
              {activeDetail.internshipOpportunities.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>
          <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 p-4 space-y-1.5">
            <p className="text-xs font-bold uppercase text-emerald-600 dark:text-emerald-400">
              Key Career Paths
            </p>
            <ul className="list-disc pl-4 text-xs text-slate-600 dark:text-slate-300 space-y-1">
              {activeDetail.careerOpportunities.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>
          <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 p-4 space-y-1.5">
            <p className="text-xs font-bold uppercase text-purple-600 dark:text-purple-400">
              Higher Study Routes
            </p>
            <ul className="list-disc pl-4 text-xs text-slate-600 dark:text-slate-300 space-y-1">
              {activeDetail.higherEducationOptions.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
