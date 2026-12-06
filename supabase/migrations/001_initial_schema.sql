-- ============================================================================
-- STUDYVERSE PostgreSQL Schema & Row Level Security (RLS)
-- Migration 001: Core 19 tables, indexes, triggers, and security policies
-- ============================================================================

create extension if not exists "pgcrypto";

-- Helper: keep updated_at current
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = timezone('utc', now());
  return new;
end;
$$;

-- 1. profiles
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  full_name text not null default '',
  current_study text not null default '',
  education_level text not null default '',
  target_subjects text[] not null default '{}',
  daily_study_hours numeric(4,2) not null default 1.5,
  preferred_language text not null default 'English',
  knowledge_level text not null default 'Beginner' check (knowledge_level in ('Beginner', 'Intermediate', 'Advanced')),
  theme_preference text not null default 'light' check (theme_preference in ('light', 'dark')),
  onboarding_completed boolean not null default false,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

-- 2. subjects
create table if not exists public.subjects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  color text not null default '#4f46e5',
  target_level text not null default 'Beginner' check (target_level in ('Beginner', 'Intermediate', 'Advanced')),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

-- 3. learning_goals
create table if not exists public.learning_goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  subject_id uuid references public.subjects(id) on delete set null,
  title text not null,
  subject_name text not null,
  description text not null default '',
  knowledge_level text not null default 'Beginner' check (knowledge_level in ('Beginner', 'Intermediate', 'Advanced')),
  duration_days integer not null check (duration_days > 0 and duration_days <= 365),
  daily_minutes integer not null default 60 check (daily_minutes >= 15 and daily_minutes <= 720),
  preferred_start_time time not null default '19:00',
  preferred_end_time time not null default '20:00',
  include_breaks boolean not null default true,
  available_days text[] not null default array['Mon','Tue','Wed','Thu','Fri','Sat','Sun'],
  start_date date not null default current_date,
  target_end_date date not null default (current_date + 10),
  status text not null default 'active' check (status in ('active', 'paused', 'completed')),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

-- 4. topics
create table if not exists public.topics (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  subject_id uuid references public.subjects(id) on delete cascade,
  goal_id uuid references public.learning_goals(id) on delete cascade,
  title text not null,
  order_index integer not null default 0,
  status text not null default 'not_started' check (status in ('not_started', 'in_progress', 'completed', 'needs_revision')),
  mastery_score numeric(5,2) not null default 0,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

-- 5. study_schedules
create table if not exists public.study_schedules (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  goal_id uuid not null references public.learning_goals(id) on delete cascade,
  title text not null,
  timezone text not null default 'UTC',
  notifications_enabled boolean not null default true,
  is_active boolean not null default true,
  ai_rationale text not null default '',
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

-- 6. study_sessions
create table if not exists public.study_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  schedule_id uuid references public.study_schedules(id) on delete cascade,
  goal_id uuid references public.learning_goals(id) on delete cascade,
  topic_id uuid references public.topics(id) on delete set null,
  session_date date not null,
  start_time time not null,
  end_time time not null,
  subject text not null,
  topic text not null,
  learning_objectives text[] not null default '{}',
  recommended_resources jsonb not null default '[]'::jsonb,
  break_minutes integer not null default 5,
  quiz_available boolean not null default true,
  status text not null default 'pending' check (status in ('pending', 'in_progress', 'completed', 'missed', 'rescheduled')),
  completed_at timestamptz,
  notes text not null default '',
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

-- 7. uploaded_documents
create table if not exists public.uploaded_documents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  source_type text not null default 'text' check (source_type in ('pdf', 'image', 'screenshot', 'text', 'pasted')),
  file_path text,
  file_mime text,
  file_size_bytes integer,
  extracted_text text not null default '',
  last_ai_mode text,
  last_ai_output text,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

-- 8. quiz_attempts
create table if not exists public.quiz_attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  session_id uuid references public.study_sessions(id) on delete set null,
  document_id uuid references public.uploaded_documents(id) on delete set null,
  subject text not null,
  topic text not null,
  difficulty text not null default 'Beginner' check (difficulty in ('Beginner', 'Intermediate', 'Advanced')),
  total_questions integer not null default 0,
  correct_count integer not null default 0,
  score_percentage numeric(5,2) not null default 0,
  time_taken_seconds integer not null default 0,
  status text not null default 'in_progress' check (status in ('in_progress', 'submitted')),
  feedback_summary text not null default '',
  recommended_revision_topics text[] not null default '{}',
  submitted_at timestamptz,
  created_at timestamptz not null default timezone('utc', now())
);

-- 9. quiz_questions
create table if not exists public.quiz_questions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  attempt_id uuid not null references public.quiz_attempts(id) on delete cascade,
  question_index integer not null default 0,
  question_type text not null check (question_type in ('mcq', 'true_false', 'fill_blank', 'short_answer', 'coding')),
  topic text not null,
  difficulty text not null default 'Beginner' check (difficulty in ('Beginner', 'Intermediate', 'Advanced')),
  prompt text not null,
  options jsonb not null default '[]'::jsonb,
  correct_answer text not null,
  explanation text not null,
  created_at timestamptz not null default timezone('utc', now())
);

-- 10. quiz_answers
create table if not exists public.quiz_answers (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  attempt_id uuid not null references public.quiz_attempts(id) on delete cascade,
  question_id uuid not null references public.quiz_questions(id) on delete cascade,
  student_answer text not null default '',
  is_correct boolean not null default false,
  ai_feedback text not null default '',
  created_at timestamptz not null default timezone('utc', now())
);

-- 11. progress_records
create table if not exists public.progress_records (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  record_date date not null default current_date,
  subject text not null,
  topic text not null default '',
  study_minutes integer not null default 0,
  sessions_completed integer not null default 0,
  quiz_score numeric(5,2),
  created_at timestamptz not null default timezone('utc', now())
);

-- 12. ai_conversations
create table if not exists public.ai_conversations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  subject text not null default 'General',
  topic text not null default '',
  explanation_mode text not null default 'beginner',
  is_saved boolean not null default true,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

-- 13. ai_messages
create table if not exists public.ai_messages (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  conversation_id uuid not null references public.ai_conversations(id) on delete cascade,
  role text not null check (role in ('user', 'assistant', 'system')),
  content text not null,
  explanation_mode text,
  understood_feedback text check (understood_feedback in ('understood', 'confused') or understood_feedback is null),
  created_at timestamptz not null default timezone('utc', now())
);

-- 14. saved_resources
create table if not exists public.saved_resources (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  resource_type text not null check (resource_type in ('youtube_video', 'youtube_search', 'ai_explanation', 'question', 'roadmap', 'bookmark')),
  title text not null,
  subject text not null default 'General',
  topic text not null default '',
  url text,
  thumbnail_url text,
  channel_name text,
  language text not null default 'English',
  content text not null default '',
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

-- 15. notifications
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  session_id uuid references public.study_sessions(id) on delete set null,
  notification_type text not null check (notification_type in ('session_reminder', 'missed_session', 'quiz_reminder', 'goal_completed', 'daily_summary', 'revision_reminder', 'system')),
  title text not null,
  body text not null,
  action_url text not null default '/dashboard',
  scheduled_for timestamptz not null default timezone('utc', now()),
  sent_at timestamptz,
  is_read boolean not null default false,
  created_at timestamptz not null default timezone('utc', now())
);

-- 16. notification_preferences
create table if not exists public.notification_preferences (
  user_id uuid primary key references auth.users(id) on delete cascade,
  enabled boolean not null default true,
  lead_minutes integer not null default 10 check (lead_minutes >= 0 and lead_minutes <= 120),
  sound_enabled boolean not null default true,
  reminder_frequency text not null default 'every_session' check (reminder_frequency in ('every_session', 'daily_digest', 'critical_only')),
  daily_summary_time time not null default '21:00',
  missed_session_alerts boolean not null default true,
  quiz_reminders boolean not null default true,
  updated_at timestamptz not null default timezone('utc', now())
);

-- 17. push_subscriptions
create table if not exists public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  endpoint text not null,
  p256dh text not null,
  auth text not null,
  user_agent text not null default '',
  created_at timestamptz not null default timezone('utc', now()),
  unique (user_id, endpoint)
);

-- 18. student_notes
create table if not exists public.student_notes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  subject text not null default 'General',
  topic text not null default '',
  content text not null default '',
  tags text[] not null default '{}',
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

-- 19. learning_streaks
create table if not exists public.learning_streaks (
  user_id uuid primary key references auth.users(id) on delete cascade,
  current_streak integer not null default 0,
  longest_streak integer not null default 0,
  last_study_date date,
  total_study_minutes integer not null default 0,
  updated_at timestamptz not null default timezone('utc', now())
);

-- ============================================================================
-- Indexes
-- ============================================================================
create index if not exists idx_learning_goals_user on public.learning_goals(user_id, status);
create index if not exists idx_study_sessions_user_date on public.study_sessions(user_id, session_date, start_time);
create index if not exists idx_topics_user_goal on public.topics(user_id, goal_id);
create index if not exists idx_quiz_attempts_user on public.quiz_attempts(user_id, created_at desc);
create index if not exists idx_quiz_questions_attempt on public.quiz_questions(attempt_id, question_index);
create index if not exists idx_progress_records_user_date on public.progress_records(user_id, record_date desc);
create index if not exists idx_ai_conversations_user on public.ai_conversations(user_id, updated_at desc);
create index if not exists idx_ai_messages_conv on public.ai_messages(conversation_id, created_at asc);
create index if not exists idx_saved_resources_user on public.saved_resources(user_id, created_at desc);
create index if not exists idx_notifications_user_sched on public.notifications(user_id, is_read, scheduled_for desc);
create index if not exists idx_student_notes_user on public.student_notes(user_id, updated_at desc);

-- ============================================================================
-- Updated_at triggers
-- ============================================================================
drop trigger if exists trg_profiles_updated_at on public.profiles;
create trigger trg_profiles_updated_at before update on public.profiles for each row execute function public.set_updated_at();

drop trigger if exists trg_subjects_updated_at on public.subjects;
create trigger trg_subjects_updated_at before update on public.subjects for each row execute function public.set_updated_at();

drop trigger if exists trg_learning_goals_updated_at on public.learning_goals;
create trigger trg_learning_goals_updated_at before update on public.learning_goals for each row execute function public.set_updated_at();

drop trigger if exists trg_topics_updated_at on public.topics;
create trigger trg_topics_updated_at before update on public.topics for each row execute function public.set_updated_at();

drop trigger if exists trg_study_schedules_updated_at on public.study_schedules;
create trigger trg_study_schedules_updated_at before update on public.study_schedules for each row execute function public.set_updated_at();

drop trigger if exists trg_study_sessions_updated_at on public.study_sessions;
create trigger trg_study_sessions_updated_at before update on public.study_sessions for each row execute function public.set_updated_at();

drop trigger if exists trg_uploaded_documents_updated_at on public.uploaded_documents;
create trigger trg_uploaded_documents_updated_at before update on public.uploaded_documents for each row execute function public.set_updated_at();

drop trigger if exists trg_ai_conversations_updated_at on public.ai_conversations;
create trigger trg_ai_conversations_updated_at before update on public.ai_conversations for each row execute function public.set_updated_at();

drop trigger if exists trg_saved_resources_updated_at on public.saved_resources;
create trigger trg_saved_resources_updated_at before update on public.saved_resources for each row execute function public.set_updated_at();

drop trigger if exists trg_student_notes_updated_at on public.student_notes;
create trigger trg_student_notes_updated_at before update on public.student_notes for each row execute function public.set_updated_at();

-- ============================================================================
-- Row Level Security (RLS) on ALL 19 tables
-- ============================================================================
alter table public.profiles enable row level security;
alter table public.subjects enable row level security;
alter table public.learning_goals enable row level security;
alter table public.topics enable row level security;
alter table public.study_schedules enable row level security;
alter table public.study_sessions enable row level security;
alter table public.uploaded_documents enable row level security;
alter table public.quiz_attempts enable row level security;
alter table public.quiz_questions enable row level security;
alter table public.quiz_answers enable row level security;
alter table public.progress_records enable row level security;
alter table public.ai_conversations enable row level security;
alter table public.ai_messages enable row level security;
alter table public.saved_resources enable row level security;
alter table public.notifications enable row level security;
alter table public.notification_preferences enable row level security;
alter table public.push_subscriptions enable row level security;
alter table public.student_notes enable row level security;
alter table public.learning_streaks enable row level security;

-- Profiles policies (uses id = auth.uid())
drop policy if exists "profiles_select_own" on public.profiles;
create policy "profiles_select_own" on public.profiles for select using (auth.uid() = id);
drop policy if exists "profiles_insert_own" on public.profiles;
create policy "profiles_insert_own" on public.profiles for insert with check (auth.uid() = id);
drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own" on public.profiles for update using (auth.uid() = id) with check (auth.uid() = id);
drop policy if exists "profiles_delete_own" on public.profiles;
create policy "profiles_delete_own" on public.profiles for delete using (auth.uid() = id);

-- Standard user_id ownership policies across remaining 18 tables
do $$
declare
  tbl text;
  tbls text[] := array[
    'subjects', 'learning_goals', 'topics', 'study_schedules', 'study_sessions',
    'uploaded_documents', 'quiz_attempts', 'quiz_questions', 'quiz_answers',
    'progress_records', 'ai_conversations', 'ai_messages', 'saved_resources',
    'notifications', 'notification_preferences', 'push_subscriptions',
    'student_notes', 'learning_streaks'
  ];
begin
  foreach tbl in array tbls loop
    execute format('drop policy if exists "%1$s_select_own" on public.%1$I;', tbl);
    execute format('create policy "%1$s_select_own" on public.%1$I for select using (auth.uid() = user_id);', tbl);

    execute format('drop policy if exists "%1$s_insert_own" on public.%1$I;', tbl);
    execute format('create policy "%1$s_insert_own" on public.%1$I for insert with check (auth.uid() = user_id);', tbl);

    execute format('drop policy if exists "%1$s_update_own" on public.%1$I;', tbl);
    execute format('create policy "%1$s_update_own" on public.%1$I for update using (auth.uid() = user_id) with check (auth.uid() = user_id);', tbl);

    execute format('drop policy if exists "%1$s_delete_own" on public.%1$I;', tbl);
    execute format('create policy "%1$s_delete_own" on public.%1$I for delete using (auth.uid() = user_id);', tbl);
  end loop;
end $$;
