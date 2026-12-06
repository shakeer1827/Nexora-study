import { supabase } from './supabase';
import { getDefaultRoadmapTemplate, SCHOLARSHIPS } from '../data/careerData';
import type {
  CareerDeadlineReminder,
  CareerEducationStage,
  CareerRoadmap,
  CareerRoadmapStep,
  CareerStudentProfile,
  CounsellorRecommendation,
  SavedCareerItem,
  ScholarshipItem,
} from '../types/career';

export interface CounsellorMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  recommendations?: CounsellorRecommendation[];
  created_at: string;
}

export interface CareerWorkspaceData {
  profile: CareerStudentProfile;
  savedItems: SavedCareerItem[];
  roadmaps: CareerRoadmap[];
  reminders: CareerDeadlineReminder[];
  counsellorMessages: CounsellorMessage[];
  schemaMigrationNeeded: boolean;
}

export function defaultCareerProfile(stage: CareerEducationStage = 'Studying 10th Standard'): CareerStudentProfile {
  return {
    education_stage: stage,
    stream_or_branch: '',
    preferred_state: 'Andhra Pradesh',
    annual_budget_inr: 'Under 1 Lakh',
    annual_family_income_inr: 'Under 2.5 Lakhs',
    previous_percentage: null,
    category: 'Prefer not to say',
    gender: 'Prefer not to say',
    interests: [],
    learning_style: 'Balanced',
    interested_abroad: false,
    target_goal: '',
  };
}

function isMissingCareerTableError(error: { code?: string; message?: string; status?: number } | null): boolean {
  if (!error) return false;
  const code = String(error.code || '');
  const msg = String(error.message || '').toLowerCase();
  return (
    code === 'PGRST205' ||
    code === '42P01' ||
    msg.includes('could not find the table') ||
    msg.includes('does not exist')
  );
}

function storageKey(userId: string): string {
  return `studyverse.career.workspace.v1.${userId}`;
}

function readLocalWorkspace(userId: string): CareerWorkspaceData {
  try {
    const raw = localStorage.getItem(storageKey(userId));
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<CareerWorkspaceData>;
      return {
        profile: parsed.profile || defaultCareerProfile(),
        savedItems: Array.isArray(parsed.savedItems) ? parsed.savedItems : [],
        roadmaps: Array.isArray(parsed.roadmaps) ? parsed.roadmaps : [],
        reminders: Array.isArray(parsed.reminders) ? parsed.reminders : [],
        counsellorMessages: Array.isArray(parsed.counsellorMessages) ? parsed.counsellorMessages : [],
        schemaMigrationNeeded: Boolean(parsed.schemaMigrationNeeded),
      };
    }
  } catch {
    // Ignore corrupt local cache
  }
  return {
    profile: defaultCareerProfile(),
    savedItems: [],
    roadmaps: [],
    reminders: [],
    counsellorMessages: [],
    schemaMigrationNeeded: false,
  };
}

function writeLocalWorkspace(userId: string, data: CareerWorkspaceData): void {
  try {
    localStorage.setItem(storageKey(userId), JSON.stringify(data));
  } catch {
    // Ignore storage quota errors
  }
}

function toIsoDateOrNull(val?: string | null): string | null {
  if (!val) return null;
  const trimmed = val.trim();
  return /^\d{4}-\d{2}-\d{2}$/.test(trimmed) ? trimmed : null;
}

export async function loadCareerWorkspace(userId: string): Promise<CareerWorkspaceData> {
  const local = readLocalWorkspace(userId);
  if (!supabase) return local;

  const { data: profileRow, error: profileErr } = await supabase
    .from('career_student_profiles')
    .select('*')
    .eq('user_id', userId)
    .maybeSingle();

  if (isMissingCareerTableError(profileErr)) {
    const fallbackSaved = await supabase
      .from('saved_resources')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false });

    const syncedSaved: SavedCareerItem[] = [...local.savedItems];
    if (!fallbackSaved.error && Array.isArray(fallbackSaved.data)) {
      for (const row of fallbackSaved.data) {
        if (typeof row.topic === 'string' && row.topic.startsWith('career:')) {
          const itemId = String(row.id);
          if (!syncedSaved.some((s) => s.item_id === row.url || s.id === itemId)) {
            syncedSaved.push({
              id: itemId,
              item_type: 'career',
              item_id: row.url || row.title,
              title: row.title,
              subtitle: row.summary || '',
              official_url: row.url,
              application_status: 'saved',
              created_at: row.created_at,
            });
          }
        }
      }
    }

    return {
      ...local,
      savedItems: syncedSaved,
      schemaMigrationNeeded: true,
    };
  }

  const [savedRes, roadmapRes, stepsRes, remRes, msgRes] = await Promise.all([
    supabase
      .from('saved_career_items')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false }),
    supabase
      .from('career_roadmaps')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false }),
    supabase
      .from('career_roadmap_steps')
      .select('*')
      .eq('user_id', userId)
      .order('step_order', { ascending: true }),
    supabase
      .from('career_deadline_reminders')
      .select('*')
      .eq('user_id', userId)
      .eq('is_dismissed', false)
      .order('reminder_date', { ascending: true }),
    supabase
      .from('career_counsellor_messages')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: true }),
  ]);

  const profile: CareerStudentProfile = profileRow
    ? {
        education_stage: profileRow.education_stage as CareerEducationStage,
        stream_or_branch: profileRow.stream_or_branch || '',
        preferred_state: profileRow.preferred_state || 'Andhra Pradesh',
        annual_budget_inr: profileRow.annual_budget_inr || 'Under 1 Lakh',
        annual_family_income_inr: profileRow.annual_family_income_inr || 'Under 2.5 Lakhs',
        previous_percentage:
          profileRow.previous_percentage !== null && profileRow.previous_percentage !== undefined
            ? Number(profileRow.previous_percentage)
            : null,
        category: profileRow.category || 'Prefer not to say',
        gender: profileRow.gender || 'Prefer not to say',
        interests: Array.isArray(profileRow.interests) ? profileRow.interests : [],
        learning_style: profileRow.learning_style || 'Balanced',
        interested_abroad: Boolean(profileRow.interested_abroad),
        target_goal: profileRow.target_goal || '',
      }
    : local.profile;

  const stepsByRoadmap = new Map<string, CareerRoadmapStep[]>();
  if (!stepsRes.error && Array.isArray(stepsRes.data)) {
    for (const s of stepsRes.data) {
      const list = stepsByRoadmap.get(s.roadmap_id) || [];
      list.push({
        id: s.id,
        step_order: s.step_order,
        title: s.title,
        description: s.description || '',
        category: s.category || 'milestone',
        target_date: s.target_date,
        official_url: s.official_url,
        is_completed: Boolean(s.is_completed),
      });
      stepsByRoadmap.set(s.roadmap_id, list);
    }
  }

  const roadmaps: CareerRoadmap[] =
    !roadmapRes.error && Array.isArray(roadmapRes.data)
      ? roadmapRes.data.map((r) => ({
          id: r.id,
          title: r.title,
          education_stage: r.education_stage as CareerEducationStage,
          target_career: r.target_career || '',
          summary: r.summary || '',
          steps: stepsByRoadmap.get(r.id) || [],
          created_at: r.created_at,
        }))
      : local.roadmaps;

  const savedItems: SavedCareerItem[] =
    !savedRes.error && Array.isArray(savedRes.data)
      ? savedRes.data.map((s) => ({
          id: s.id,
          item_type: s.item_type,
          item_id: s.item_id,
          title: s.title,
          subtitle: s.subtitle || '',
          official_url: s.official_url,
          application_status: s.application_status || 'saved',
          notes: s.notes || '',
          created_at: s.created_at,
        }))
      : local.savedItems;

  const reminders: CareerDeadlineReminder[] =
    !remRes.error && Array.isArray(remRes.data)
      ? remRes.data.map((r) => ({
          id: r.id,
          item_type: r.item_type,
          item_id: r.item_id,
          title: r.title,
          reminder_date: r.reminder_date,
          official_url: r.official_url,
          notes: r.notes || '',
        }))
      : local.reminders;

  const counsellorMessages: CounsellorMessage[] =
    !msgRes.error && Array.isArray(msgRes.data)
      ? msgRes.data.map((m) => ({
          id: m.id,
          role: m.role,
          content: m.content,
          recommendations: Array.isArray(m.recommendations) ? m.recommendations : [],
          created_at: m.created_at,
        }))
      : local.counsellorMessages;

  const merged: CareerWorkspaceData = {
    profile,
    savedItems,
    roadmaps,
    reminders,
    counsellorMessages,
    schemaMigrationNeeded: false,
  };
  writeLocalWorkspace(userId, merged);
  return merged;
}

export async function saveCareerProfile(userId: string, profile: CareerStudentProfile): Promise<void> {
  const local = readLocalWorkspace(userId);
  local.profile = profile;
  writeLocalWorkspace(userId, local);

  if (!supabase) return;
  const { error } = await supabase.from('career_student_profiles').upsert(
    {
      user_id: userId,
      education_stage: profile.education_stage,
      stream_or_branch: profile.stream_or_branch,
      preferred_state: profile.preferred_state,
      annual_budget_inr: profile.annual_budget_inr,
      annual_family_income_inr: profile.annual_family_income_inr,
      previous_percentage: profile.previous_percentage,
      category: profile.category,
      gender: profile.gender,
      interests: profile.interests,
      learning_style: profile.learning_style,
      interested_abroad: profile.interested_abroad,
      target_goal: profile.target_goal,
    },
    { onConflict: 'user_id' }
  );

  if (error && !isMissingCareerTableError(error)) {
    throw error;
  }
}

export async function upsertSavedCareerItem(
  userId: string,
  item: Omit<SavedCareerItem, 'id' | 'created_at'>
): Promise<SavedCareerItem> {
  const local = readLocalWorkspace(userId);
  const existingIdx = local.savedItems.findIndex(
    (s) => s.item_type === item.item_type && s.item_id === item.item_id
  );
  const fallbackRecord: SavedCareerItem = {
    ...item,
    id: existingIdx >= 0 ? local.savedItems[existingIdx].id : crypto.randomUUID(),
    created_at: new Date().toISOString(),
  };

  if (supabase) {
    const { data, error } = await supabase
      .from('saved_career_items')
      .upsert(
        {
          user_id: userId,
          item_type: item.item_type,
          item_id: item.item_id,
          title: item.title,
          subtitle: item.subtitle,
          official_url: item.official_url ?? null,
          application_status: item.application_status,
          notes: item.notes ?? '',
        },
        { onConflict: 'user_id,item_type,item_id' }
      )
      .select()
      .single();

    if (!error && data) {
      fallbackRecord.id = data.id;
      fallbackRecord.created_at = data.created_at;
    } else if (isMissingCareerTableError(error)) {
      await supabase.from('saved_resources').insert({
        user_id: userId,
        topic: `career:${item.item_type}`,
        title: item.title,
        url: item.official_url || '',
        resource_type: 'bookmark',
        summary: item.subtitle,
      });
    }
  }

  if (existingIdx >= 0) {
    local.savedItems[existingIdx] = fallbackRecord;
  } else {
    local.savedItems.unshift(fallbackRecord);
  }
  writeLocalWorkspace(userId, local);
  return fallbackRecord;
}

export async function updateSavedCareerStatus(
  userId: string,
  savedId: string,
  status: SavedCareerItem['application_status']
): Promise<void> {
  const local = readLocalWorkspace(userId);
  local.savedItems = local.savedItems.map((item) =>
    item.id === savedId ? { ...item, application_status: status } : item
  );
  writeLocalWorkspace(userId, local);

  if (supabase) {
    await supabase
      .from('saved_career_items')
      .update({ application_status: status })
      .eq('id', savedId)
      .eq('user_id', userId);
  }
}

export async function removeSavedCareerItem(userId: string, savedId: string): Promise<void> {
  const local = readLocalWorkspace(userId);
  local.savedItems = local.savedItems.filter((item) => item.id !== savedId);
  writeLocalWorkspace(userId, local);

  if (supabase) {
    await supabase.from('saved_career_items').delete().eq('id', savedId).eq('user_id', userId);
  }
}

export async function createCareerRoadmap(
  userId: string,
  input: {
    title: string;
    education_stage: CareerEducationStage;
    target_career: string;
    summary: string;
    steps: Array<{
      step_order: number;
      title: string;
      description: string;
      category: string;
      target_date?: string | null;
      official_url?: string | null;
    }>;
  }
): Promise<CareerRoadmap> {
  const local = readLocalWorkspace(userId);
  const roadmapId = crypto.randomUUID();
  const createdAt = new Date().toISOString();

  const steps: CareerRoadmapStep[] = input.steps.map((s, idx) => ({
    id: crypto.randomUUID(),
    step_order: s.step_order || idx + 1,
    title: s.title,
    description: s.description,
    category: s.category || 'Milestone',
    target_date: s.target_date ?? null,
    official_url: s.official_url ?? null,
    is_completed: false,
  }));

  let roadmap: CareerRoadmap = {
    id: roadmapId,
    title: input.title,
    education_stage: input.education_stage,
    target_career: input.target_career,
    summary: input.summary,
    steps,
    created_at: createdAt,
  };

  if (supabase) {
    const { data: rData, error: rErr } = await supabase
      .from('career_roadmaps')
      .insert({
        user_id: userId,
        title: input.title,
        education_stage: input.education_stage,
        target_career: input.target_career,
        summary: input.summary,
      })
      .select()
      .single();

    if (!rErr && rData) {
      const { data: sData, error: sErr } = await supabase
        .from('career_roadmap_steps')
        .insert(
          steps.map((s) => ({
            user_id: userId,
            roadmap_id: rData.id,
            step_order: s.step_order,
            title: s.target_date && !toIsoDateOrNull(s.target_date) ? `${s.title} (${s.target_date})` : s.title,
            description: s.description,
            category: s.category,
            target_date: toIsoDateOrNull(s.target_date),
            official_url: s.official_url ?? null,
            is_completed: false,
          }))
        )
        .select()
        .order('step_order', { ascending: true });

      if (!sErr && Array.isArray(sData)) {
        roadmap = {
          id: rData.id,
          title: rData.title,
          education_stage: rData.education_stage as CareerEducationStage,
          target_career: rData.target_career || '',
          summary: rData.summary || '',
          steps: sData.map((row) => ({
            id: row.id,
            step_order: row.step_order,
            title: row.title,
            description: row.description || '',
            category: row.category || 'Milestone',
            target_date: row.target_date,
            official_url: row.official_url,
            is_completed: Boolean(row.is_completed),
          })),
          created_at: rData.created_at,
        };
      }
    } else if (isMissingCareerTableError(rErr)) {
      await supabase.from('saved_resources').insert({
        user_id: userId,
        topic: `career:roadmap`,
        title: input.title,
        url: '',
        resource_type: 'roadmap',
        summary: input.summary,
      });
    }
  }

  local.roadmaps.unshift(roadmap);
  writeLocalWorkspace(userId, local);
  return roadmap;
}

export async function seedStarterRoadmapForStage(
  userId: string,
  stage: CareerEducationStage
): Promise<CareerRoadmap> {
  const starterSteps = getDefaultRoadmapTemplate(stage);
  return createCareerRoadmap(userId, {
    title: `${stage} — Career Starter Roadmap`,
    education_stage: stage,
    target_career: stage,
    summary: `Step-by-step verified roadmap tailored for ${stage}.`,
    steps: starterSteps.map((s, idx) => ({
      step_order: idx + 1,
      title: s.title,
      description: s.description,
      category: s.category,
      official_url: s.official_url ?? null,
    })),
  });
}

export async function toggleRoadmapStepCompletion(
  userId: string,
  roadmapId: string,
  stepId: string,
  isCompleted: boolean
): Promise<void> {
  const local = readLocalWorkspace(userId);
  local.roadmaps = local.roadmaps.map((rm) =>
    rm.id === roadmapId
      ? {
          ...rm,
          steps: rm.steps.map((s) => (s.id === stepId ? { ...s, is_completed: isCompleted } : s)),
        }
      : rm
  );
  writeLocalWorkspace(userId, local);

  if (supabase) {
    await supabase
      .from('career_roadmap_steps')
      .update({
        is_completed: isCompleted,
        completed_at: isCompleted ? new Date().toISOString() : null,
      })
      .eq('id', stepId)
      .eq('user_id', userId);
  }
}

export async function addCustomRoadmapStep(
  userId: string,
  roadmapId: string,
  step: { title: string; description: string; category: string; target_date?: string | null }
): Promise<CareerRoadmapStep> {
  const local = readLocalWorkspace(userId);
  const target = local.roadmaps.find((r) => r.id === roadmapId);
  const nextOrder = target ? target.steps.length + 1 : 1;

  let newStep: CareerRoadmapStep = {
    id: crypto.randomUUID(),
    step_order: nextOrder,
    title: step.title,
    description: step.description,
    category: step.category,
    target_date: step.target_date ?? null,
    is_completed: false,
  };

  if (supabase) {
    const { data, error } = await supabase
      .from('career_roadmap_steps')
      .insert({
        user_id: userId,
        roadmap_id: roadmapId,
        step_order: nextOrder,
        title: step.title,
        description: step.description,
        category: step.category,
        target_date: toIsoDateOrNull(step.target_date),
        is_completed: false,
      })
      .select()
      .single();

    if (!error && data) {
      newStep = {
        id: data.id,
        step_order: data.step_order,
        title: data.title,
        description: data.description || '',
        category: data.category || 'Custom',
        target_date: data.target_date,
        is_completed: Boolean(data.is_completed),
      };
    }
  }

  local.roadmaps = local.roadmaps.map((r) =>
    r.id === roadmapId ? { ...r, steps: [...r.steps, newStep] } : r
  );
  writeLocalWorkspace(userId, local);
  return newStep;
}

export async function addCareerReminder(
  userId: string,
  reminder: Omit<CareerDeadlineReminder, 'id'>
): Promise<CareerDeadlineReminder> {
  const local = readLocalWorkspace(userId);
  let record: CareerDeadlineReminder = {
    id: crypto.randomUUID(),
    ...reminder,
  };

  if (supabase) {
    const { data, error } = await supabase
      .from('career_deadline_reminders')
      .insert({
        user_id: userId,
        item_type: reminder.item_type,
        item_id: reminder.item_id,
        title: reminder.title,
        reminder_date: reminder.reminder_date,
        official_url: reminder.official_url ?? null,
        notes: reminder.notes ?? '',
      })
      .select()
      .single();

    if (!error && data) {
      record = {
        id: data.id,
        item_type: data.item_type,
        item_id: data.item_id,
        title: data.title,
        reminder_date: data.reminder_date,
        official_url: data.official_url,
        notes: data.notes || '',
      };
    }

    // Also add an entry to STUDYVERSE core notifications table so the bell badge reflects it
    await supabase.from('notifications').insert({
      user_id: userId,
      title: `Career Reminder Set: ${reminder.title}`,
      message: `Scheduled reminder for ${reminder.reminder_date}. ${reminder.notes || 'Check official portal for live updates.'}`,
      notification_type: 'system',
    });
  }

  local.reminders.push(record);
  writeLocalWorkspace(userId, local);
  return record;
}

export async function dismissCareerReminder(userId: string, reminderId: string): Promise<void> {
  const local = readLocalWorkspace(userId);
  local.reminders = local.reminders.filter((r) => r.id !== reminderId);
  writeLocalWorkspace(userId, local);

  if (supabase) {
    await supabase
      .from('career_deadline_reminders')
      .update({ is_dismissed: true })
      .eq('id', reminderId)
      .eq('user_id', userId);
  }
}

export async function appendCounsellorMessage(
  userId: string,
  message: Omit<CounsellorMessage, 'id' | 'created_at'>,
  intakeSnapshot: Record<string, unknown> = {}
): Promise<CounsellorMessage> {
  const local = readLocalWorkspace(userId);
  let record: CounsellorMessage = {
    id: crypto.randomUUID(),
    ...message,
    created_at: new Date().toISOString(),
  };

  if (supabase) {
    const { data, error } = await supabase
      .from('career_counsellor_messages')
      .insert({
        user_id: userId,
        role: message.role,
        content: message.content,
        intake_profile: intakeSnapshot,
        recommendations: message.recommendations || [],
      })
      .select()
      .single();

    if (!error && data) {
      record = {
        id: data.id,
        role: data.role,
        content: data.content,
        recommendations: Array.isArray(data.recommendations) ? data.recommendations : [],
        created_at: data.created_at,
      };
    }
  }

  local.counsellorMessages.push(record);
  writeLocalWorkspace(userId, local);
  return record;
}

export interface ScholarshipMatchResult {
  scholarship: ScholarshipItem;
  matchStatus: 'Preliminary Match' | 'Check Portal Status / Criteria';
  matchReasons: string[];
  caveat: string;
}

export interface ScholarshipMatcherInput {
  stage: CareerEducationStage;
  state: string;
  category: string;
  gender: string;
  isPwD: boolean;
  annualIncomeInr: number;
  percentage: number;
  courseKeyword: string;
}

/**
 * Performs transparent, non-guaranteed preliminary matching against verified scholarship rules.
 */
export function matchScholarshipsPreliminary(input: ScholarshipMatcherInput): ScholarshipMatchResult[] {
  const results: ScholarshipMatchResult[] = [];

  for (const s of SCHOLARSHIPS) {
    const stageFit = s.eligibleStages.includes(input.stage);
    const stateFit =
      s.eligibleStates.includes('All India') ||
      s.eligibleStates.some((st) => st.toLowerCase() === input.state.trim().toLowerCase());

    const genderFit =
      s.eligibleGenders.includes('All') ||
      (input.gender === 'Female' && s.eligibleGenders.includes('Female')) ||
      (input.isPwD && s.eligibleGenders.includes('PwD'));

    const normalizedCat = input.category.trim().toLowerCase();
    const categoryFit =
      !normalizedCat ||
      normalizedCat === 'all' ||
      s.eligibleCategories.some((c) => {
        const cl = c.toLowerCase();
        return cl === 'all' || cl.includes('all') || cl.includes(normalizedCat) || normalizedCat.includes(cl);
      });

    const incomeFit = s.incomeLimitInr === null || input.annualIncomeInr <= s.incomeLimitInr;
    const marksFit = s.minMarksPct === null || input.percentage >= s.minMarksPct;
    const courseFit =
      !input.courseKeyword.trim() ||
      s.eligibleCourses.some(
        (c) =>
          c.toLowerCase().includes(input.courseKeyword.trim().toLowerCase()) ||
          c.toLowerCase().includes('all') ||
          c.toLowerCase().includes('technical')
      );

    if (stageFit && stateFit && genderFit && categoryFit && incomeFit && marksFit && courseFit) {
      const reasons: string[] = [
        `Matches stage (${input.stage})`,
        `State criteria (${s.eligibleStates.join(', ')})`,
      ];
      if (s.incomeLimitInr !== null) {
        reasons.push(`Income within ${s.incomeLimitLabel}`);
      }
      if (s.minMarksPct !== null) {
        reasons.push(`Meets marks threshold (${s.minMarksPct}%+)`);
      }
      if (s.eligibleGenders.includes('Female')) {
        reasons.push('Girl child / Women focused scheme');
      }
      if (s.eligibleGenders.includes('PwD')) {
        reasons.push('Divyang / PwD focused scheme');
      }

      const isRestructured = s.deadlineStatus.toLowerCase().includes('verify') || s.deadlineStatus.toLowerCase().includes('restruct');
      results.push({
        scholarship: s,
        matchStatus: isRestructured ? 'Check Portal Status / Criteria' : 'Preliminary Match',
        matchReasons: reasons,
        caveat:
          'Preliminary screen only — final eligibility depends on current-year official notification, institute verification, Aadhaar/bank seeding, and income/caste certificate validation.',
      });
    }
  }

  return results;
}

export function calculateDaysRemaining(isoDate?: string | null): number | null {
  if (!isoDate || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return null;
  const target = new Date(`${isoDate}T00:00:00`);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const diffMs = target.getTime() - today.getTime();
  return Math.ceil(diffMs / (1000 * 60 * 60 * 24));
}
