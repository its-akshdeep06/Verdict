-- VERDICT Migration 002: Teams, Hashed Join Codes, Email Invitations & Concurrency-Safe RPCs

create table if not exists public.teams (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  track_id uuid references public.event_tracks(id) on delete set null,
  name text not null,
  leader_id uuid references auth.users(id) on delete set null,
  status text not null default 'Active' check (status in ('Active', 'Incomplete', 'Disqualified', 'Withdrawn', 'Empty')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (event_id, name)
);

alter table public.teams enable row level security;

create table if not exists public.team_members (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  team_id uuid not null references public.teams(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role_label text not null default 'Builder',
  joined_at timestamptz not null default now(),
  left_at timestamptz
);

-- Invariant: a participant cannot belong to TWO active teams in the same event!
create unique index if not exists idx_unique_active_team_member_per_event
  on public.team_members (event_id, user_id)
  where left_at is null;

create index if not exists idx_team_members_team_active
  on public.team_members (team_id, joined_at asc)
  where left_at is null;

alter table public.team_members enable row level security;

-- Store ONLY cryptographic SHA-256 hash of high-entropy join codes
create table if not exists public.team_join_codes (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  team_id uuid not null references public.teams(id) on delete cascade,
  code_hash text not null unique,
  created_by uuid not null references auth.users(id),
  expires_at timestamptz not null,
  revoked_at timestamptz,
  max_uses int check (max_uses is null or max_uses >= 1),
  use_count int not null default 0 check (use_count >= 0),
  created_at timestamptz not null default now()
);

create index if not exists idx_team_join_codes_team on public.team_join_codes (team_id, expires_at);

alter table public.team_join_codes enable row level security;

create table if not exists public.team_invitations (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  team_id uuid not null references public.teams(id) on delete cascade,
  email text not null,
  token_hash text not null unique,
  invited_by uuid not null references auth.users(id),
  expires_at timestamptz not null,
  accepted_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz not null default now()
);

alter table public.team_invitations enable row level security;

-- =====================================================================
-- HELPER FUNCTIONS
-- =====================================================================
create or replace function public.is_team_member(p_team_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.team_members tm
    where tm.team_id = p_team_id
      and tm.user_id = auth.uid()
      and tm.left_at is null
  );
$$;

create or replace function public.is_team_leader(p_team_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.teams t
    where t.id = p_team_id
      and t.leader_id = auth.uid()
      and t.status <> 'Empty'
  );
$$;

-- =====================================================================
-- RLS POLICIES (Strict team roster privacy!)
-- =====================================================================
create policy teams_select_own_or_organizer on public.teams
  for select using (
    public.is_team_member(id)
    or public.has_event_role(event_id, 'organizer')
  );

create policy team_members_select_own_or_organizer on public.team_members
  for select using (
    public.is_team_member(team_id)
    or public.has_event_role(event_id, 'organizer')
  );

-- Join code hashes visible only to team leader / organizer
create policy join_codes_select_leader_or_org on public.team_join_codes
  for select using (
    public.is_team_leader(team_id)
    or public.has_event_role(event_id, 'organizer')
  );
create policy join_codes_manage_leader on public.team_join_codes
  for all using (public.is_team_leader(team_id))
  with check (public.is_team_leader(team_id));

create policy team_invitations_manage_leader_or_org on public.team_invitations
  for all using (
    public.is_team_leader(team_id)
    or public.has_event_role(event_id, 'organizer')
  )
  with check (
    public.is_team_leader(team_id)
    or public.has_event_role(event_id, 'organizer')
  );

-- =====================================================================
-- TRANSACTION-SAFE ATOMIC TEAM RPCs
-- =====================================================================
create or replace function public.create_team_atomic(
  p_event_id uuid,
  p_name text,
  p_track_id uuid
)
returns public.teams
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_team public.teams;
  v_team_cutoff timestamptz;
begin
  if v_user_id is null then
    raise exception 'UNAUTHORIZED';
  end if;

  if not public.has_event_role(p_event_id, 'participant') then
    raise exception 'FORBIDDEN: Active participant membership required';
  end if;

  select team_formation_closes_at into v_team_cutoff
  from public.event_schedules where event_id = p_event_id;

  if v_team_cutoff is not null and now() > v_team_cutoff then
    raise exception 'WINDOW_CLOSED: Team formation deadline has passed';
  end if;

  if exists (
    select 1 from public.team_members
    where event_id = p_event_id and user_id = v_user_id and left_at is null
  ) then
    raise exception 'CONFLICT: Already belong to an active team in this event';
  end if;

  insert into public.teams (event_id, track_id, name, leader_id, status)
  values (p_event_id, p_track_id, trim(p_name), v_user_id, 'Active')
  returning * into v_team;

  insert into public.team_members (event_id, team_id, user_id, role_label)
  values (p_event_id, v_team.id, v_user_id, 'Team Lead');

  insert into public.audit_logs (event_id, actor_user_id, actor_role, action, entity_type, entity_id, new_value)
  values (p_event_id, v_user_id, 'participant', 'team.created', 'team', v_team.id::text, jsonb_build_object('name', v_team.name, 'leader_id', v_user_id));

  return v_team;
end;
$$;

create or replace function public.join_team_by_code_atomic(
  p_event_id uuid,
  p_code_hash text
)
returns public.teams
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_code public.team_join_codes;
  v_team public.teams;
  v_max_size int;
  v_active_count int;
  v_team_cutoff timestamptz;
begin
  if v_user_id is null then
    raise exception 'UNAUTHORIZED';
  end if;

  if not public.has_event_role(p_event_id, 'participant') then
    raise exception 'FORBIDDEN: Active participant membership required';
  end if;

  select team_formation_closes_at into v_team_cutoff
  from public.event_schedules where event_id = p_event_id;

  if v_team_cutoff is not null and now() > v_team_cutoff then
    raise exception 'WINDOW_CLOSED: Team formation deadline has passed';
  end if;

  -- Lock join code record first
  select * into v_code
  from public.team_join_codes
  where code_hash = p_code_hash
    and event_id = p_event_id
  for update;

  if not found then
    raise exception 'NOT_FOUND: Invalid join code for this event';
  end if;

  if v_code.revoked_at is not null then
    raise exception 'CONFLICT: Join code has been revoked';
  end if;

  if v_code.expires_at <= now() then
    raise exception 'CONFLICT: Join code has expired';
  end if;

  if v_code.max_uses is not null and v_code.use_count >= v_code.max_uses then
    raise exception 'CONFLICT: Join code usage limit reached';
  end if;

  -- Lock team row to serialize concurrent join attempts strictly!
  select * into v_team
  from public.teams
  where id = v_code.team_id
  for update;

  if v_team.status in ('Disqualified', 'Withdrawn', 'Empty') then
    raise exception 'CONFLICT: Team is not accepting members';
  end if;

  if exists (
    select 1 from public.team_members
    where event_id = p_event_id and user_id = v_user_id and left_at is null
  ) then
    raise exception 'CONFLICT: Already belong to an active team in this event';
  end if;

  select max_team_size into v_max_size
  from public.event_rules where event_id = p_event_id;

  select count(*) into v_active_count
  from public.team_members
  where team_id = v_team.id and left_at is null;

  if v_max_size is not null and v_active_count >= v_max_size then
    raise exception 'CONFLICT: Team is already at maximum capacity';
  end if;

  insert into public.team_members (event_id, team_id, user_id, role_label)
  values (p_event_id, v_team.id, v_user_id, 'Builder');

  update public.team_join_codes
  set use_count = use_count + 1
  where id = v_code.id;

  insert into public.audit_logs (event_id, actor_user_id, actor_role, action, entity_type, entity_id, new_value)
  values (p_event_id, v_user_id, 'participant', 'team.member_joined', 'team', v_team.id::text, jsonb_build_object('user_id', v_user_id, 'via', 'join_code'));

  return v_team;
end;
$$;

create or replace function public.leave_team_with_succession(
  p_team_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_team public.teams;
  v_next_leader uuid;
begin
  if v_user_id is null then
    raise exception 'UNAUTHORIZED';
  end if;

  select * into v_team from public.teams where id = p_team_id for update;
  if not found then
    raise exception 'NOT_FOUND: Team not found';
  end if;

  if not exists (
    select 1 from public.team_members
    where team_id = p_team_id and user_id = v_user_id and left_at is null
  ) then
    raise exception 'FORBIDDEN: Not an active member of this team';
  end if;

  update public.team_members
  set left_at = now()
  where team_id = p_team_id and user_id = v_user_id and left_at is null;

  if v_team.leader_id = v_user_id then
    -- Longest-standing remaining active member becomes leader
    select user_id into v_next_leader
    from public.team_members
    where team_id = p_team_id and left_at is null
    order by joined_at asc, id asc
    limit 1;

    if v_next_leader is not null then
      update public.teams
      set leader_id = v_next_leader, updated_at = now()
      where id = p_team_id;

      insert into public.audit_logs (
        event_id, actor_user_id, actor_role, action, entity_type, entity_id, old_value, new_value, reason
      ) values (
        v_team.event_id, v_user_id, 'participant', 'team.leader_transferred', 'team', p_team_id::text,
        jsonb_build_object('leader_id', v_user_id),
        jsonb_build_object('leader_id', v_next_leader),
        'Automatic transfer to longest-standing active member after leader departure'
      );

      insert into public.notifications (event_id, recipient_user_id, title, body, href)
      values (
        v_team.event_id, v_next_leader,
        'You are now Team Leader',
        format('Leadership of "%s" transferred to you automatically.', v_team.name),
        '/participant/team'
      );
    else
      update public.teams
      set leader_id = null, status = 'Empty', updated_at = now()
      where id = p_team_id;

      insert into public.audit_logs (
        event_id, actor_user_id, actor_role, action, entity_type, entity_id, old_value, new_value, reason
      ) values (
        v_team.event_id, v_user_id, 'participant', 'team.emptied', 'team', p_team_id::text,
        jsonb_build_object('leader_id', v_user_id, 'status', v_team.status),
        jsonb_build_object('leader_id', null, 'status', 'Empty'),
        'Last remaining member departed the team'
      );
    end if;
  else
    insert into public.audit_logs (
      event_id, actor_user_id, actor_role, action, entity_type, entity_id, new_value
    ) values (
      v_team.event_id, v_user_id, 'participant', 'team.member_left', 'team', p_team_id::text,
      jsonb_build_object('user_id', v_user_id)
    );
  end if;

  return jsonb_build_object('team_id', p_team_id, 'new_leader_id', v_next_leader);
end;
$$;
