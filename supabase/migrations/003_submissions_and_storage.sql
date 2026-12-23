-- VERDICT Migration 003: Submissions, Immutable Receipts & Private Storage Bucket

create table if not exists public.submissions (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  team_id uuid not null references public.teams(id) on delete cascade,
  docket_id text not null,
  track_id uuid references public.event_tracks(id) on delete set null,
  title text not null default '',
  tagline text not null default '',
  problem text not null default '',
  target_users text not null default '',
  solution text not null default '',
  value_proposition text not null default '',
  differentiator text not null default '',
  features text[] not null default '{}',
  tech_stack text[] not null default '{}',
  github_url text not null default '',
  live_demo_url text not null default '',
  video_url text not null default '',
  pre_existing_work_disclosure text not null default '',
  ai_tools_disclosure text not null default '',
  status text not null default 'Draft' check (status in ('Draft', 'Submitted', 'Locked', 'Reopened')),
  submitted_at timestamptz,
  reopened_reason text,
  reopened_deadline_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- Invariant: strictly ONE submission per team per event
  unique (event_id, team_id),
  unique (event_id, docket_id)
);

create index if not exists idx_submissions_event_status on public.submissions (event_id, status);

alter table public.submissions enable row level security;

create table if not exists public.submission_files (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  submission_id uuid not null references public.submissions(id) on delete cascade,
  team_id uuid not null references public.teams(id) on delete cascade,
  storage_bucket text not null default 'submission-files',
  storage_path text not null unique,
  original_filename text not null,
  mime_type text not null check (mime_type in ('application/pdf', 'image/png', 'image/jpeg', 'image/webp')),
  size_bytes bigint not null check (size_bytes > 0 and size_bytes <= 26214400),
  category text not null default 'other' check (category in ('presentation', 'screenshot', 'diagram', 'other')),
  uploaded_by uuid not null references auth.users(id),
  upload_status text not null default 'pending' check (upload_status in ('pending', 'confirmed', 'rejected')),
  created_at timestamptz not null default now()
);

create index if not exists idx_submission_files_submission on public.submission_files (submission_id);

alter table public.submission_files enable row level security;

create table if not exists public.submission_receipts (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  submission_id uuid not null references public.submissions(id) on delete cascade,
  receipt_code text not null unique,
  content_sha256 text not null,
  submitted_by uuid not null references auth.users(id),
  submitted_at timestamptz not null default now()
);

alter table public.submission_receipts enable row level security;

-- Immutable receipts
drop trigger if exists trg_receipts_immutable on public.submission_receipts;
create trigger trg_receipts_immutable
  before update or delete on public.submission_receipts
  for each row execute function public.prevent_audit_mutation();

-- =====================================================================
-- RLS FOR SUBMISSIONS & FILES (leader-only writes; members view; judges assigned-only added in 004)
-- =====================================================================
create policy submissions_select_team_or_org on public.submissions
  for select using (
    public.is_team_member(team_id)
    or public.has_event_role(event_id, 'organizer')
  );

create policy submissions_insert_leader on public.submissions
  for insert with check (
    public.is_team_leader(team_id)
    and status = 'Draft'
    and exists (
      select 1 from public.event_schedules es
      where es.event_id = submissions.event_id
        and now() >= es.submission_opens_at
        and now() <= es.submission_closes_at
    )
  );

create policy submissions_update_leader_open on public.submissions
  for update using (
    public.is_team_leader(team_id)
    and status in ('Draft', 'Reopened')
    and (
      (status = 'Reopened' and reopened_deadline_at is not null and now() <= reopened_deadline_at)
      or exists (
        select 1 from public.event_schedules es
        where es.event_id = submissions.event_id
          and now() >= es.submission_opens_at
          and now() <= es.submission_closes_at
      )
    )
  )
  with check (
    public.is_team_leader(team_id)
  );

create policy submissions_update_organizer on public.submissions
  for update using (public.has_event_role(event_id, 'organizer'))
  with check (public.has_event_role(event_id, 'organizer'));

create policy submission_files_select_team_or_org on public.submission_files
  for select using (
    public.is_team_member(team_id)
    or public.has_event_role(event_id, 'organizer')
  );

create policy submission_files_insert_leader on public.submission_files
  for insert with check (
    public.is_team_leader(team_id)
    and uploaded_by = auth.uid()
  );

create policy submission_files_update_leader on public.submission_files
  for update using (public.is_team_leader(team_id))
  with check (public.is_team_leader(team_id));

create policy submission_files_delete_leader on public.submission_files
  for delete using (
    public.is_team_leader(team_id)
    and exists (
      select 1 from public.submissions s
      where s.id = submission_id and s.status in ('Draft', 'Reopened')
    )
  );

create policy receipts_select_team_or_org on public.submission_receipts
  for select using (
    exists (
      select 1 from public.submissions s
      where s.id = submission_id
        and (public.is_team_member(s.team_id) or public.has_event_role(s.event_id, 'organizer'))
    )
  );

create policy receipts_insert_leader on public.submission_receipts
  for insert with check (
    submitted_by = auth.uid()
    and exists (
      select 1 from public.submissions s
      where s.id = submission_id and public.is_team_leader(s.team_id)
    )
  );

-- =====================================================================
-- PRIVATE SUPABASE STORAGE BUCKET (NEVER PUBLIC)
-- =====================================================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'submission-files',
  'submission-files',
  false,
  26214400,
  array['application/pdf', 'image/png', 'image/jpeg', 'image/webp']
)
on conflict (id) do update
  set public = false,
      file_size_limit = 26214400,
      allowed_mime_types = array['application/pdf', 'image/png', 'image/jpeg', 'image/webp'];

-- Storage path convention: {event_id}/{team_id}/{submission_id}/{file_uuid}.{ext}
drop policy if exists storage_submission_leader_insert on storage.objects;
create policy storage_submission_leader_insert on storage.objects
  for insert with check (
    bucket_id = 'submission-files'
    and exists (
      select 1 from public.teams t
      where t.id::text = (storage.foldername(name))[2]
        and t.event_id::text = (storage.foldername(name))[1]
        and t.leader_id = auth.uid()
    )
  );

drop policy if exists storage_submission_member_or_org_select on storage.objects;
create policy storage_submission_member_or_org_select on storage.objects
  for select using (
    bucket_id = 'submission-files'
    and (
      public.is_team_member(((storage.foldername(name))[2])::uuid)
      or public.has_event_role(((storage.foldername(name))[1])::uuid, 'organizer')
    )
  );
