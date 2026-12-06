-- ============================================================================
-- STUDYVERSE Migration 002: Auth Signup Trigger & Private Storage Bucket
-- ============================================================================

-- Automatically provision profile, notification_preferences, and learning_streaks
-- when a new user signs up via Supabase Auth (handles email verification safely).
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, full_name)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name', '')
  )
  on conflict (id) do update
    set email = excluded.email;

  insert into public.notification_preferences (user_id)
  values (new.id)
  on conflict (user_id) do nothing;

  insert into public.learning_streaks (user_id)
  values (new.id)
  on conflict (user_id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Private Storage bucket for student uploaded PDFs, handwritten images, screenshots
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'study-materials',
  'study-materials',
  false,
  10485760,
  array['application/pdf', 'image/png', 'image/jpeg', 'image/webp', 'text/plain', 'text/markdown']
)
on conflict (id) do nothing;

-- Storage RLS: users may only access files under their own <auth.uid()>/ folder
drop policy if exists "study_materials_select_own" on storage.objects;
create policy "study_materials_select_own"
  on storage.objects for select
  using (bucket_id = 'study-materials' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "study_materials_insert_own" on storage.objects;
create policy "study_materials_insert_own"
  on storage.objects for insert
  with check (bucket_id = 'study-materials' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "study_materials_update_own" on storage.objects;
create policy "study_materials_update_own"
  on storage.objects for update
  using (bucket_id = 'study-materials' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "study_materials_delete_own" on storage.objects;
create policy "study_materials_delete_own"
  on storage.objects for delete
  using (bucket_id = 'study-materials' and (storage.foldername(name))[1] = auth.uid()::text);
