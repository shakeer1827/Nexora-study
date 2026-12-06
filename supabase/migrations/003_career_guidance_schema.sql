-- ============================================================================
-- STUDYVERSE Migration 003: AI Career Guidance & Education Planner Schema
-- Adds student career profiles, verified educational reference catalogs,
-- saved items, personalized roadmaps, reminders, and counsellor chats with RLS.
-- ============================================================================

-- 1. career_student_profiles (per-user career & education context)
create table if not exists public.career_student_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  education_stage text not null default 'Studying 10th Standard' check (
    education_stage in (
      'Studying 10th Standard',
      'Completed 10th Standard',
      'Studying Intermediate 1st Year',
      'Studying Intermediate 2nd Year',
      'Completed Intermediate (12th)',
      'Studying Diploma',
      'Completed Diploma',
      'Studying Degree',
      'Completed Degree'
    )
  ),
  stream_or_branch text not null default '',
  preferred_state text not null default 'Andhra Pradesh',
  annual_budget_inr text not null default 'Under 1 Lakh',
  annual_family_income_inr text not null default 'Under 2.5 Lakhs',
  previous_percentage numeric(5,2),
  category text not null default 'Prefer not to say',
  gender text not null default 'Prefer not to say',
  interests text[] not null default '{}',
  learning_style text not null default 'Balanced',
  interested_abroad boolean not null default false,
  target_goal text not null default '',
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

-- 2. Public verified educational reference catalogs (read-only for clients)
create table if not exists public.career_courses (
  id text primary key,
  stage_group text not null check (stage_group in ('after_10th', 'after_12th', 'diploma', 'iti_vocational', 'btech_branch')),
  category text not null,
  title text not null,
  short_name text not null default '',
  duration text not null,
  eligibility text not null,
  subjects_included text[] not null default '{}',
  what_you_learn text not null,
  entrance_exams text[] not null default '{}',
  higher_education_options text[] not null default '{}',
  career_opportunities text[] not null default '{}',
  skills_required text[] not null default '{}',
  official_source_name text not null,
  official_url text not null,
  last_verified_date date not null default current_date,
  metadata jsonb not null default '{}'::jsonb
);

create table if not exists public.career_entrance_exams (
  id text primary key,
  name text not null,
  full_name text not null,
  category text not null check (category in ('Engineering', 'Polytechnic', 'Medical', 'General & Central Universities', 'Law', 'Architecture & Design')),
  target_stages text[] not null default '{}',
  purpose text not null,
  eligibility_criteria text not null,
  required_subjects text[] not null default '{}',
  age_criteria text not null,
  application_window text not null,
  exam_window text not null,
  application_fee text not null,
  exam_pattern text not null,
  syllabus_summary text not null,
  counselling_process text not null,
  preparation_resources text[] not null default '{}',
  previous_papers_url text not null default '',
  official_url text not null,
  source_name text not null,
  last_verified_date date not null default current_date,
  upcoming_date_iso date,
  is_date_tentative boolean not null default true
);

create table if not exists public.career_scholarships (
  id text primary key,
  name text not null,
  provider text not null,
  scope text not null check (scope in ('National', 'Andhra Pradesh', 'Private / Foundation')),
  eligibility_criteria text not null,
  required_marks text not null,
  income_limit_inr numeric(12,2),
  income_limit_label text not null,
  eligible_categories text[] not null default '{}',
  eligible_genders text[] not null default array['All'],
  eligible_states text[] not null default array['All India'],
  eligible_courses text[] not null default '{}',
  eligible_stages text[] not null default '{}',
  benefit_amount text not null,
  application_window text not null,
  deadline_status text not null,
  required_documents text[] not null default '{}',
  application_steps text[] not null default '{}',
  renewal_process text not null,
  official_url text not null,
  source_name text not null,
  last_verified_date date not null default current_date
);

create table if not exists public.career_colleges (
  id text primary key,
  name text not null,
  state text not null,
  district text not null,
  city text not null,
  college_type text not null check (college_type in ('Government', 'Central / Autonomous', 'Private')),
  courses_offered text[] not null default '{}',
  branches text[] not null default '{}',
  eligibility text not null,
  admission_process text not null,
  accepted_exams text[] not null default '{}',
  cutoff_note text not null,
  annual_fee_inr_estimate integer not null default 0,
  fee_structure text not null,
  hostel_facilities text not null,
  placement_stats text not null,
  accreditation text not null,
  official_url text not null,
  source_name text not null,
  last_verified_date date not null default current_date
);

-- 3. User-owned career planning tables
create table if not exists public.saved_career_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  item_type text not null check (item_type in ('career', 'course', 'branch', 'exam', 'scholarship', 'college', 'counsellor_note')),
  item_id text not null,
  title text not null,
  subtitle text not null default '',
  official_url text,
  application_status text not null default 'saved' check (application_status in ('saved', 'preparing', 'applied', 'awarded')),
  notes text not null default '',
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default timezone('utc', now()),
  unique (user_id, item_type, item_id)
);

create table if not exists public.career_roadmaps (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  education_stage text not null,
  target_career text not null default '',
  summary text not null default '',
  is_active boolean not null default true,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.career_roadmap_steps (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  roadmap_id uuid not null references public.career_roadmaps(id) on delete cascade,
  step_order integer not null default 1,
  title text not null,
  description text not null default '',
  category text not null default 'milestone',
  target_date date,
  official_url text,
  is_completed boolean not null default false,
  completed_at timestamptz,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.career_deadline_reminders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  item_type text not null check (item_type in ('exam', 'scholarship', 'roadmap_step')),
  item_id text not null,
  title text not null,
  reminder_date date not null,
  official_url text,
  notes text not null default '',
  is_dismissed boolean not null default false,
  created_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.career_counsellor_messages (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('user', 'assistant')),
  content text not null,
  intake_profile jsonb not null default '{}'::jsonb,
  recommendations jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default timezone('utc', now())
);

-- Indexes
create index if not exists idx_saved_career_items_user on public.saved_career_items(user_id, created_at desc);
create index if not exists idx_career_roadmaps_user on public.career_roadmaps(user_id, created_at desc);
create index if not exists idx_career_roadmap_steps_roadmap on public.career_roadmap_steps(roadmap_id, step_order asc);
create index if not exists idx_career_reminders_user on public.career_deadline_reminders(user_id, reminder_date asc);
create index if not exists idx_career_counsellor_msgs_user on public.career_counsellor_messages(user_id, created_at asc);

-- Updated_at triggers
drop trigger if exists trg_career_student_profiles_updated_at on public.career_student_profiles;
create trigger trg_career_student_profiles_updated_at before update on public.career_student_profiles for each row execute function public.set_updated_at();

drop trigger if exists trg_career_roadmaps_updated_at on public.career_roadmaps;
create trigger trg_career_roadmaps_updated_at before update on public.career_roadmaps for each row execute function public.set_updated_at();

drop trigger if exists trg_career_roadmap_steps_updated_at on public.career_roadmap_steps;
create trigger trg_career_roadmap_steps_updated_at before update on public.career_roadmap_steps for each row execute function public.set_updated_at();

-- Enable RLS
alter table public.career_student_profiles enable row level security;
alter table public.career_courses enable row level security;
alter table public.career_entrance_exams enable row level security;
alter table public.career_scholarships enable row level security;
alter table public.career_colleges enable row level security;
alter table public.saved_career_items enable row level security;
alter table public.career_roadmaps enable row level security;
alter table public.career_roadmap_steps enable row level security;
alter table public.career_deadline_reminders enable row level security;
alter table public.career_counsellor_messages enable row level security;

-- Public read-only access for verified reference tables
do $$
declare
  pub_tbl text;
  pub_tbls text[] := array['career_courses', 'career_entrance_exams', 'career_scholarships', 'career_colleges'];
begin
  foreach pub_tbl in array pub_tbls loop
    execute format('drop policy if exists "%1$s_public_read" on public.%1$I;', pub_tbl);
    execute format('create policy "%1$s_public_read" on public.%1$I for select using (true);', pub_tbl);
  end loop;
end $$;

-- User-owned CRUD RLS policies
do $$
declare
  usr_tbl text;
  usr_tbls text[] := array[
    'career_student_profiles',
    'saved_career_items',
    'career_roadmaps',
    'career_roadmap_steps',
    'career_deadline_reminders',
    'career_counsellor_messages'
  ];
begin
  foreach usr_tbl in array usr_tbls loop
    execute format('drop policy if exists "%1$s_select_own" on public.%1$I;', usr_tbl);
    execute format('create policy "%1$s_select_own" on public.%1$I for select using (auth.uid() = user_id);', usr_tbl);

    execute format('drop policy if exists "%1$s_insert_own" on public.%1$I;', usr_tbl);
    execute format('create policy "%1$s_insert_own" on public.%1$I for insert with check (auth.uid() = user_id);', usr_tbl);

    execute format('drop policy if exists "%1$s_update_own" on public.%1$I;', usr_tbl);
    execute format('create policy "%1$s_update_own" on public.%1$I for update using (auth.uid() = user_id) with check (auth.uid() = user_id);', usr_tbl);

    execute format('drop policy if exists "%1$s_delete_own" on public.%1$I;', usr_tbl);
    execute format('create policy "%1$s_delete_own" on public.%1$I for delete using (auth.uid() = user_id);', usr_tbl);
  end loop;
end $$;
