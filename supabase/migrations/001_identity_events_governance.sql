-- VERDICT Migration 001: Identity, Events, Schedules, Governance & Core RLS Helpers
-- Additive migration — does NOT modify or drop existing security-hardening migrations.

create extension if not exists "pgcrypto";

-- =====================================================================
-- 1. PROFILES (Never stores passwords or elevated role flags)
-- =====================================================================
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null unique,
  full_name text not null,
  title text,
  organization text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

-- Automatically create profile row on Auth signup. NEVER grants judge/organizer roles.
create or replace function public.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, full_name)
  values (
    new.id,
    lower(new.email),
    coalesce(nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''), split_part(new.email, '@', 1))
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_auth_user();

-- =====================================================================
-- 2. EVENTS, SCHEDULES, RULES & PUBLIC METADATA
-- =====================================================================
create table if not exists public.events (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  docket_code text not null unique,
  name text not null,
  tagline text not null,
  description text not null default '',
  organizer_org text not null default '',
  location text not null default '',
  format text not null default 'Hybrid' check (format in ('Online', 'Hybrid', 'In-Person')),
  status text not null default 'Draft' check (status in (
    'Draft', 'Registration Open', 'Submission Open', 'Submission Locked',
    'Judging', 'Review Insights', 'Results Ready', 'Published', 'Archived'
  )),
  featured boolean not null default false,
  is_public boolean not null default true,
  iana_timezone text not null default 'UTC',
  contact_email text not null default '',
  reveal_at timestamptz,
  reveal_by uuid references auth.users(id),
  published_snapshot_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.events enable row level security;

create table if not exists public.event_schedules (
  event_id uuid primary key references public.events(id) on delete cascade,
  registration_opens_at timestamptz not null,
  registration_closes_at timestamptz not null,
  team_formation_closes_at timestamptz not null,
  event_starts_at timestamptz not null,
  event_ends_at timestamptz not null,
  submission_opens_at timestamptz not null,
  submission_closes_at timestamptz not null,
  judging_starts_at timestamptz not null,
  judging_closes_at timestamptz not null,
  results_announcement_at timestamptz not null,
  updated_at timestamptz not null default now(),
  constraint chk_reg_window check (registration_opens_at < registration_closes_at),
  constraint chk_event_window check (event_starts_at < event_ends_at),
  constraint chk_sub_window check (submission_opens_at < submission_closes_at),
  constraint chk_judge_window check (judging_starts_at < judging_closes_at)
);

alter table public.event_schedules enable row level security;

create table if not exists public.event_rules (
  event_id uuid primary key references public.events(id) on delete cascade,
  eligibility text not null default '',
  solo_allowed boolean not null default true,
  min_team_size int not null default 1 check (min_team_size >= 1),
  max_team_size int not null default 4 check (max_team_size >= min_team_size),
  accepted_mime_types text[] not null default array['application/pdf','image/png','image/jpeg','image/webp'],
  max_upload_size_mb int not null default 15 check (max_upload_size_mb between 1 and 25),
  late_policy text not null default 'Locked at deadline unless reopened by an organizer with a recorded reason.',
  judges_required_per_project int not null default 3 check (judges_required_per_project between 1 and 10),
  score_scale_max int not null default 10 check (score_scale_max between 5 and 100),
  public_show_criterion_averages boolean not null default true,
  public_show_approved_feedback boolean not null default false,
  public_show_links boolean not null default true
);

alter table public.event_rules enable row level security;

create table if not exists public.event_tracks (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  name text not null,
  description text not null default '',
  instructions text,
  position int not null default 1,
  unique (event_id, name)
);

alter table public.event_tracks enable row level security;

create table if not exists public.event_schedule_items (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  phase text not null,
  title text not null,
  display_time text not null,
  description text not null default '',
  position int not null default 1
);

alter table public.event_schedule_items enable row level security;

create table if not exists public.event_prizes (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  rank_label text not null,
  title text not null,
  amount text not null,
  notes text,
  position int not null default 1
);

alter table public.event_prizes enable row level security;

create table if not exists public.event_faqs (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  question text not null,
  answer text not null,
  position int not null default 1
);

alter table public.event_faqs enable row level security;

-- =====================================================================
-- 3. EVENT-SCOPED MEMBERSHIPS & INVITATIONS
-- =====================================================================
create table if not exists public.event_memberships (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('participant', 'judge', 'organizer')),
  status text not null default 'active' check (status in ('active', 'suspended')),
  joined_at timestamptz not null default now(),
  unique (event_id, user_id)
);

create index if not exists idx_event_memberships_user on public.event_memberships (user_id, event_id);
create index if not exists idx_event_memberships_event_role on public.event_memberships (event_id, role, status);

alter table public.event_memberships enable row level security;

create table if not exists public.event_invitations (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  email text not null,
  role text not null check (role in ('judge', 'organizer')),
  token_hash text not null unique,
  invitee_name text,
  invitee_title text,
  invitee_organization text,
  invitee_expertise text[] not null default '{}',
  invited_by uuid not null references auth.users(id),
  expires_at timestamptz not null,
  accepted_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_event_invitations_lookup on public.event_invitations (event_id, lower(email));

alter table public.event_invitations enable row level security;

-- =====================================================================
-- 4. ANNOUNCEMENTS, APPEND-ONLY AUDIT LOGS & NOTIFICATIONS
-- =====================================================================
create table if not exists public.announcements (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  title text not null,
  body text not null,
  pinned boolean not null default false,
  author_id uuid not null references auth.users(id),
  created_at timestamptz not null default now()
);

alter table public.announcements enable row level security;

create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  event_id uuid references public.events(id) on delete set null,
  actor_user_id uuid references auth.users(id) on delete set null,
  actor_role text not null,
  action text not null,
  entity_type text not null,
  entity_id text,
  reason text,
  old_value jsonb,
  new_value jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_audit_logs_event_time on public.audit_logs (event_id, created_at desc);

alter table public.audit_logs enable row level security;

-- Strictly append-only audit log enforcement
create or replace function public.prevent_audit_mutation()
returns trigger
language plpgsql
as $$
begin
  raise exception 'audit_logs is append-only; % is not permitted', tg_op;
end;
$$;

drop trigger if exists trg_audit_no_update_delete on public.audit_logs;
create trigger trg_audit_no_update_delete
  before update or delete on public.audit_logs
  for each row execute function public.prevent_audit_mutation();

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  event_id uuid references public.events(id) on delete cascade,
  recipient_user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  body text not null,
  href text,
  read_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_notifications_recipient on public.notifications (recipient_user_id, read_at, created_at desc);

alter table public.notifications enable row level security;

-- =====================================================================
-- 5. CORE AUTHORIZATION HELPER FUNCTIONS (SECURITY DEFINER)
-- =====================================================================
create or replace function public.has_event_role(p_event_id uuid, p_role text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.event_memberships em
    where em.event_id = p_event_id
      and em.user_id = auth.uid()
      and em.role = p_role
      and em.status = 'active'
  );
$$;

create or replace function public.is_event_member(p_event_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.event_memberships em
    where em.event_id = p_event_id
      and em.user_id = auth.uid()
      and em.status = 'active'
  );
$$;

create or replace function public.is_event_revealed(p_event_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.events e
    where e.id = p_event_id
      and e.reveal_at is not null
      and e.reveal_at <= now()
  );
$$;

-- =====================================================================
-- 6. RLS POLICIES FOR MIGRATION 001 TABLES
-- =====================================================================

-- Profiles: users read/update only their own profile; organizers can view event members' names/emails
create policy profiles_select_own on public.profiles
  for select using (id = auth.uid());

create policy profiles_select_organizer_event_members on public.profiles
  for select using (
    exists (
      select 1 from public.event_memberships me
      join public.event_memberships target on target.event_id = me.event_id
      where me.user_id = auth.uid()
        and me.role = 'organizer'
        and me.status = 'active'
        and target.user_id = profiles.id
    )
  );

create policy profiles_update_own on public.profiles
  for update using (id = auth.uid())
  with check (id = auth.uid());

-- Events & public catalog metadata
create policy events_select_public_or_member on public.events
  for select using (is_public = true or public.is_event_member(id));

create policy events_update_organizer on public.events
  for update using (public.has_event_role(id, 'organizer'))
  with check (public.has_event_role(id, 'organizer'));

create policy schedules_select_visible on public.event_schedules
  for select using (
    exists (select 1 from public.events e where e.id = event_id and (e.is_public or public.is_event_member(e.id)))
  );
create policy schedules_update_organizer on public.event_schedules
  for update using (public.has_event_role(event_id, 'organizer'))
  with check (public.has_event_role(event_id, 'organizer'));

create policy rules_select_visible on public.event_rules
  for select using (
    exists (select 1 from public.events e where e.id = event_id and (e.is_public or public.is_event_member(e.id)))
  );
create policy rules_update_organizer on public.event_rules
  for update using (public.has_event_role(event_id, 'organizer'))
  with check (public.has_event_role(event_id, 'organizer'));

create policy tracks_select_visible on public.event_tracks
  for select using (
    exists (select 1 from public.events e where e.id = event_id and (e.is_public or public.is_event_member(e.id)))
  );
create policy tracks_manage_organizer on public.event_tracks
  for all using (public.has_event_role(event_id, 'organizer'))
  with check (public.has_event_role(event_id, 'organizer'));

create policy schedule_items_select_visible on public.event_schedule_items
  for select using (
    exists (select 1 from public.events e where e.id = event_id and (e.is_public or public.is_event_member(e.id)))
  );
create policy schedule_items_manage_organizer on public.event_schedule_items
  for all using (public.has_event_role(event_id, 'organizer'))
  with check (public.has_event_role(event_id, 'organizer'));

create policy prizes_select_visible on public.event_prizes
  for select using (
    exists (select 1 from public.events e where e.id = event_id and (e.is_public or public.is_event_member(e.id)))
  );
create policy prizes_manage_organizer on public.event_prizes
  for all using (public.has_event_role(event_id, 'organizer'))
  with check (public.has_event_role(event_id, 'organizer'));

create policy faqs_select_visible on public.event_faqs
  for select using (
    exists (select 1 from public.events e where e.id = event_id and (e.is_public or public.is_event_member(e.id)))
  );
create policy faqs_manage_organizer on public.event_faqs
  for all using (public.has_event_role(event_id, 'organizer'))
  with check (public.has_event_role(event_id, 'organizer'));

-- Event memberships: self-join ONLY as participant on public open events!
create policy memberships_select_self_or_organizer on public.event_memberships
  for select using (user_id = auth.uid() or public.has_event_role(event_id, 'organizer'));

create policy memberships_insert_participant_self_join on public.event_memberships
  for insert with check (
    user_id = auth.uid()
    and role = 'participant'
    and status = 'active'
    and exists (
      select 1 from public.events e
      where e.id = event_id
        and e.is_public = true
        and e.status in ('Registration Open', 'Submission Open')
    )
  );

-- Event invitations: organizer-managed; invitee never reads token_hash directly
create policy event_invitations_manage_organizer on public.event_invitations
  for all using (public.has_event_role(event_id, 'organizer'))
  with check (public.has_event_role(event_id, 'organizer'));

-- Announcements
create policy announcements_select_member on public.announcements
  for select using (public.is_event_member(event_id));
create policy announcements_insert_organizer on public.announcements
  for insert with check (public.has_event_role(event_id, 'organizer') and author_id = auth.uid());

-- Audit logs: append-only (select for organizer only; NO update/delete policies)
create policy audit_select_organizer on public.audit_logs
  for select using (event_id is not null and public.has_event_role(event_id, 'organizer'));

create policy audit_insert_authenticated on public.audit_logs
  for insert with check (
    auth.uid() is not null
    and actor_user_id = auth.uid()
    and event_id is not null
    and public.is_event_member(event_id)
  );

-- Notifications: strictly recipient-scoped
create policy notifications_select_recipient on public.notifications
  for select using (recipient_user_id = auth.uid());
create policy notifications_update_recipient on public.notifications
  for update using (recipient_user_id = auth.uid())
  with check (recipient_user_id = auth.uid());
create policy notifications_insert_organizer on public.notifications
  for insert with check (event_id is not null and public.has_event_role(event_id, 'organizer'));
