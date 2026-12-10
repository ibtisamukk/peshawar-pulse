-- Peshawar Pulse: Civic Intelligence & Community Verification Schema
-- Uses Supabase Database (Postgres + RLS + Triggers), Realtime, Auth, and Storage

-- 1. Private schema for internal trigger logic (never exposed via Data API)
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

-- 2. Issues table
create table if not exists public.issues (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(trim(title)) between 3 and 140),
  description text not null default '' check (char_length(description) <= 1000),
  category text not null check (
    category in ('road_damage', 'garbage', 'streetlight', 'water', 'traffic', 'power', 'other')
  ),
  area text not null check (char_length(trim(area)) between 2 and 80),
  location_detail text not null default '' check (char_length(location_detail) <= 160),
  lat double precision not null check (lat between 33.85 and 34.15),
  lng double precision not null check (lng between 71.35 and 71.75),
  status text not null default 'active' check (status in ('active', 'resolved')),
  confirmations_count integer not null default 1 check (confirmations_count >= 0),
  photo_url text,
  reporter_id uuid not null references auth.users (id) on delete cascade,
  reporter_name text not null default 'Peshawar Resident' check (char_length(trim(reporter_name)) between 1 and 80),
  resolved_by uuid references auth.users (id) on delete set null,
  resolved_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 3. Community Verification confirmations table ("Still happening")
create table if not exists public.issue_confirmations (
  id uuid primary key default gen_random_uuid(),
  issue_id uuid not null references public.issues (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  constraint issue_confirmations_unique_user_per_issue unique (issue_id, user_id)
);

-- 4. Live activity updates / verification log per issue
create table if not exists public.issue_updates (
  id uuid primary key default gen_random_uuid(),
  issue_id uuid not null references public.issues (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  author_name text not null default 'Peshawar Resident' check (char_length(trim(author_name)) between 1 and 80),
  update_type text not null check (update_type in ('reported', 'confirmed', 'resolved', 'reopened', 'comment')),
  note text not null default '' check (char_length(note) <= 500),
  created_at timestamptz not null default now()
);

-- 5. Indexes for fast priority sorting, filtering, and FK joins
create index if not exists idx_issues_priority
  on public.issues (status, confirmations_count desc, created_at desc);
create index if not exists idx_issues_area
  on public.issues (area);
create index if not exists idx_issues_category
  on public.issues (category);
create index if not exists idx_issues_reporter_id
  on public.issues (reporter_id);
create index if not exists idx_issue_confirmations_issue_id
  on public.issue_confirmations (issue_id);
create index if not exists idx_issue_confirmations_user_id
  on public.issue_confirmations (user_id);
create index if not exists idx_issue_updates_issue_created
  on public.issue_updates (issue_id, created_at desc);

-- 6. Triggers to keep confirmations_count & initial audit log strictly accurate
create or replace function private.sync_issue_confirmations_count()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  target_issue_id uuid;
begin
  target_issue_id := coalesce(new.issue_id, old.issue_id);
  update public.issues
  set
    confirmations_count = (
      select count(*)::integer
      from public.issue_confirmations
      where issue_id = target_issue_id
    ),
    updated_at = now()
  where id = target_issue_id;
  return null;
end;
$$;

drop trigger if exists trg_sync_issue_confirmations on public.issue_confirmations;
create trigger trg_sync_issue_confirmations
after insert or delete on public.issue_confirmations
for each row execute function private.sync_issue_confirmations_count();

create or replace function private.on_issue_created()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.issue_confirmations (issue_id, user_id)
  values (new.id, new.reporter_id)
  on conflict (issue_id, user_id) do nothing;

  insert into public.issue_updates (issue_id, user_id, author_name, update_type, note)
  values (
    new.id,
    new.reporter_id,
    new.reporter_name,
    'reported',
    'Reported live from ' || new.area
  );
  return new;
end;
$$;

drop trigger if exists trg_on_issue_created on public.issues;
create trigger trg_on_issue_created
after insert on public.issues
for each row execute function private.on_issue_created();

-- 7. Safe community status toggle RPC (mark resolved / reopen without exposing arbitrary column edits)
create or replace function public.set_issue_status(
  p_issue_id uuid,
  p_status text,
  p_note text default '',
  p_author_name text default 'Peshawar Resident'
)
returns public.issues
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_issue public.issues;
  v_clean_author text;
  v_clean_note text;
begin
  if v_uid is null then
    raise exception 'Authentication required to update issue status';
  end if;

  if p_status not in ('active', 'resolved') then
    raise exception 'Invalid status: %', p_status;
  end if;

  v_clean_author := coalesce(nullif(trim(p_author_name), ''), 'Peshawar Resident');
  v_clean_note := coalesce(trim(p_note), '');

  update public.issues
  set
    status = p_status,
    resolved_by = case when p_status = 'resolved' then v_uid else null end,
    resolved_at = case when p_status = 'resolved' then now() else null end,
    updated_at = now()
  where id = p_issue_id
  returning * into v_issue;

  if not found then
    raise exception 'Issue not found';
  end if;

  insert into public.issue_updates (issue_id, user_id, author_name, update_type, note)
  values (
    p_issue_id,
    v_uid,
    left(v_clean_author, 80),
    case when p_status = 'resolved' then 'resolved' else 'reopened' end,
    case
      when v_clean_note <> '' then left(v_clean_note, 500)
      when p_status = 'resolved' then 'Marked as resolved by community member'
      else 'Reopened — issue reported as still active'
    end
  );

  return v_issue;
end;
$$;

revoke all on function public.set_issue_status(uuid, text, text, text) from public, anon;
grant execute on function public.set_issue_status(uuid, text, text, text) to authenticated;

-- 8. Explicit Data API grants + Row Level Security
grant usage on schema public to anon, authenticated;
grant select on public.issues, public.issue_confirmations, public.issue_updates to anon, authenticated;
grant insert, update, delete on public.issues to authenticated;
grant insert, delete on public.issue_confirmations to authenticated;
grant insert on public.issue_updates to authenticated;

alter table public.issues enable row level security;
alter table public.issue_confirmations enable row level security;
alter table public.issue_updates enable row level security;

-- Issues policies
drop policy if exists "Anyone can view civic issues" on public.issues;
create policy "Anyone can view civic issues"
  on public.issues for select
  to anon, authenticated
  using (true);

drop policy if exists "Authenticated residents can report issues" on public.issues;
create policy "Authenticated residents can report issues"
  on public.issues for insert
  to authenticated
  with check ((select auth.uid()) = reporter_id);

drop policy if exists "Reporters can edit their own issues" on public.issues;
create policy "Reporters can edit their own issues"
  on public.issues for update
  to authenticated
  using ((select auth.uid()) = reporter_id)
  with check ((select auth.uid()) = reporter_id);

drop policy if exists "Reporters can delete their own issues" on public.issues;
create policy "Reporters can delete their own issues"
  on public.issues for delete
  to authenticated
  using ((select auth.uid()) = reporter_id);

-- Confirmations policies
drop policy if exists "Anyone can view confirmations" on public.issue_confirmations;
create policy "Anyone can view confirmations"
  on public.issue_confirmations for select
  to anon, authenticated
  using (true);

drop policy if exists "Authenticated residents can confirm issues" on public.issue_confirmations;
create policy "Authenticated residents can confirm issues"
  on public.issue_confirmations for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "Residents can withdraw their own confirmation" on public.issue_confirmations;
create policy "Residents can withdraw their own confirmation"
  on public.issue_confirmations for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- Updates policies
drop policy if exists "Anyone can view issue activity timeline" on public.issue_updates;
create policy "Anyone can view issue activity timeline"
  on public.issue_updates for select
  to anon, authenticated
  using (true);

drop policy if exists "Authenticated residents can post issue updates" on public.issue_updates;
create policy "Authenticated residents can post issue updates"
  on public.issue_updates for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

-- 9. Enable Supabase Realtime for live community updates
alter table public.issues replica identity full;
alter table public.issue_confirmations replica identity full;

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'issues'
  ) then
    alter publication supabase_realtime add table public.issues;
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'issue_confirmations'
  ) then
    alter publication supabase_realtime add table public.issue_confirmations;
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'issue_updates'
  ) then
    alter publication supabase_realtime add table public.issue_updates;
  end if;
end $$;

-- 10. Supabase Storage bucket & policies for issue photo evidence
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'issue-photos',
  'issue-photos',
  true,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp', 'image/gif']
)
on conflict (id) do update
set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Public can view issue photos" on storage.objects;
create policy "Public can view issue photos"
  on storage.objects for select
  to anon, authenticated
  using (bucket_id = 'issue-photos');

drop policy if exists "Authenticated users can upload issue photos" on storage.objects;
create policy "Authenticated users can upload issue photos"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'issue-photos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists "Users can update their own issue photos" on storage.objects;
create policy "Users can update their own issue photos"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'issue-photos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  )
  with check (
    bucket_id = 'issue-photos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists "Users can delete their own issue photos" on storage.objects;
create policy "Users can delete their own issue photos"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'issue-photos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );
