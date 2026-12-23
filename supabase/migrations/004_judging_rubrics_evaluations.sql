-- VERDICT Migration 004: Judges, Assignments, Rubric Versioning, Evaluations & Blind-Review RLS

create table if not exists public.judge_profiles (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null default '',
  organization text not null default '',
  expertise text[] not null default '{}',
  role_status text not null default 'Active' check (role_status in ('Active', 'Invited', 'Inactive')),
  created_at timestamptz not null default now(),
  unique (event_id, user_id)
);

alter table public.judge_profiles enable row level security;

create table if not exists public.judge_assignments (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  judge_id uuid not null references auth.users(id) on delete cascade,
  submission_id uuid not null references public.submissions(id) on delete cascade,
  assigned_by uuid not null references auth.users(id),
  assigned_at timestamptz not null default now(),
  status text not null default 'Not Started' check (status in ('Not Started', 'In Progress', 'Submitted', 'Revision Requested')),
  conflict_state text not null default 'None' check (conflict_state in ('None', 'Declared', 'Resolved')),
  conflict_reason text,
  conflict_declared_at timestamptz,
  -- Per judge-assignment extension (default scope per spec)
  extension_deadline_at timestamptz,
  extension_reason text,
  extension_authorized_by uuid references auth.users(id),
  -- Invariant: NO duplicate assignment for same judge + submission
  unique (event_id, judge_id, submission_id)
);

create index if not exists idx_judge_assignments_judge on public.judge_assignments (event_id, judge_id);
create index if not exists idx_judge_assignments_submission on public.judge_assignments (submission_id);

alter table public.judge_assignments enable row level security;

-- Helper: true ONLY when caller is an actively assigned, non-conflicted judge
create or replace function public.is_assigned_judge(p_submission_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.judge_assignments ja
    join public.event_memberships em
      on em.event_id = ja.event_id
      and em.user_id = ja.judge_id
      and em.role = 'judge'
      and em.status = 'active'
    where ja.submission_id = p_submission_id
      and ja.judge_id = auth.uid()
      and ja.conflict_state <> 'Declared'
  );
$$;

-- Now grant assigned judges read access to their assigned submissions, files & Storage objects
drop policy if exists submissions_select_assigned_judge on public.submissions;
create policy submissions_select_assigned_judge on public.submissions
  for select using (public.is_assigned_judge(id));

drop policy if exists submission_files_select_assigned_judge on public.submission_files;
create policy submission_files_select_assigned_judge on public.submission_files
  for select using (public.is_assigned_judge(submission_id));

drop policy if exists storage_submission_assigned_judge_select on storage.objects;
create policy storage_submission_assigned_judge_select on storage.objects
  for select using (
    bucket_id = 'submission-files'
    and public.is_assigned_judge(((storage.foldername(name))[3])::uuid)
  );

-- Minimal team name/track access for assigned judges (never full roster/emails)
drop policy if exists teams_select_assigned_judge on public.teams;
create policy teams_select_assigned_judge on public.teams
  for select using (
    exists (
      select 1 from public.submissions s
      where s.team_id = teams.id and public.is_assigned_judge(s.id)
    )
  );

-- =====================================================================
-- IMMUTABLE RUBRIC VERSIONING
-- =====================================================================
create table if not exists public.rubric_versions (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  version_number int not null,
  status text not null default 'active' check (status in ('draft', 'active', 'locked')),
  locked_at timestamptz,
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  unique (event_id, version_number)
);

alter table public.rubric_versions enable row level security;

create table if not exists public.rubric_criteria (
  id uuid primary key default gen_random_uuid(),
  rubric_version_id uuid not null references public.rubric_versions(id) on delete cascade,
  position int not null,
  name text not null,
  description text not null default '',
  weight numeric(5,2) not null check (weight > 0 and weight <= 100),
  max_score int not null check (max_score between 1 and 100),
  required_comment boolean not null default true
);

alter table public.rubric_criteria enable row level security;

-- Prevent mutating criteria of a locked rubric version
create or replace function public.prevent_locked_rubric_edit()
returns trigger
language plpgsql
as $$
declare
  v_status text;
  v_id uuid := coalesce(new.rubric_version_id, old.rubric_version_id);
begin
  select status into v_status from public.rubric_versions where id = v_id;
  if v_status = 'locked' then
    raise exception 'LOCKED: Rubric version is locked after first submitted evaluation; create a new version instead';
  end if;
  return coalesce(new, old);
end;
$$;

drop trigger if exists trg_rubric_criteria_lock on public.rubric_criteria;
create trigger trg_rubric_criteria_lock
  before insert or update or delete on public.rubric_criteria
  for each row execute function public.prevent_locked_rubric_edit();

-- =====================================================================
-- EVALUATIONS, SCORES & IMMUTABLE REVISIONS
-- =====================================================================
create table if not exists public.evaluations (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  assignment_id uuid not null unique references public.judge_assignments(id) on delete cascade,
  rubric_version_id uuid not null references public.rubric_versions(id),
  judge_id uuid not null references auth.users(id) on delete cascade,
  submission_id uuid not null references public.submissions(id) on delete cascade,
  status text not null default 'In Progress' check (status in ('In Progress', 'Submitted', 'Revision Requested')),
  overall_summary text,
  submitted_at timestamptz,
  updated_at timestamptz not null default now()
);

create index if not exists idx_evaluations_event_sub_status on public.evaluations (event_id, submission_id, status);

alter table public.evaluations enable row level security;

create table if not exists public.evaluation_scores (
  id uuid primary key default gen_random_uuid(),
  evaluation_id uuid not null references public.evaluations(id) on delete cascade,
  criterion_id uuid not null references public.rubric_criteria(id),
  score numeric(5,2) not null check (score >= 1),
  comment text not null default '',
  unique (evaluation_id, criterion_id)
);

alter table public.evaluation_scores enable row level security;

create table if not exists public.evaluation_revisions (
  id uuid primary key default gen_random_uuid(),
  evaluation_id uuid not null references public.evaluations(id) on delete cascade,
  revision_number int not null,
  authorized_by uuid not null references auth.users(id),
  authorization_reason text not null,
  authorized_at timestamptz not null default now(),
  submitted_by uuid references auth.users(id),
  submitted_at timestamptz,
  previous_payload jsonb not null,
  unique (evaluation_id, revision_number)
);

alter table public.evaluation_revisions enable row level security;

drop trigger if exists trg_eval_revisions_no_delete on public.evaluation_revisions;
create trigger trg_eval_revisions_no_delete
  before delete on public.evaluation_revisions
  for each row execute function public.prevent_audit_mutation();

-- Lock rubric_version automatically when the FIRST evaluation is submitted against it!
create or replace function public.lock_rubric_on_first_submit()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.status = 'Submitted' and (tg_op = 'INSERT' or old.status is distinct from 'Submitted') then
    update public.rubric_versions
    set status = 'locked', locked_at = coalesce(locked_at, now())
    where id = new.rubric_version_id and status <> 'locked';
  end if;
  return new;
end;
$$;

drop trigger if exists trg_lock_rubric_on_submit on public.evaluations;
create trigger trg_lock_rubric_on_submit
  after insert or update of status on public.evaluations
  for each row execute function public.lock_rubric_on_first_submit();

-- =====================================================================
-- RLS POLICIES — NON-NEGOTIABLE BLIND JUDGING & PEER ISOLATION!
-- =====================================================================
create policy judge_profiles_select_own_or_org on public.judge_profiles
  for select using (user_id = auth.uid() or public.has_event_role(event_id, 'organizer'));
create policy judge_profiles_manage_org on public.judge_profiles
  for all using (public.has_event_role(event_id, 'organizer'))
  with check (public.has_event_role(event_id, 'organizer'));

create policy assignments_select_own_or_org on public.judge_assignments
  for select using (judge_id = auth.uid() or public.has_event_role(event_id, 'organizer'));
create policy assignments_manage_org on public.judge_assignments
  for all using (public.has_event_role(event_id, 'organizer'))
  with check (public.has_event_role(event_id, 'organizer'));
create policy assignments_update_conflict_judge on public.judge_assignments
  for update using (judge_id = auth.uid() and conflict_state = 'None')
  with check (judge_id = auth.uid() and conflict_state = 'Declared');

create policy rubric_versions_select_member on public.rubric_versions
  for select using (public.is_event_member(event_id));
create policy rubric_versions_manage_org on public.rubric_versions
  for all using (public.has_event_role(event_id, 'organizer'))
  with check (public.has_event_role(event_id, 'organizer'));

create policy rubric_criteria_select_member on public.rubric_criteria
  for select using (
    exists (
      select 1 from public.rubric_versions rv
      where rv.id = rubric_version_id and public.is_event_member(rv.event_id)
    )
  );
create policy rubric_criteria_manage_org on public.rubric_criteria
  for all using (
    exists (
      select 1 from public.rubric_versions rv
      where rv.id = rubric_version_id and public.has_event_role(rv.event_id, 'organizer')
    )
  )
  with check (
    exists (
      select 1 from public.rubric_versions rv
      where rv.id = rubric_version_id and public.has_event_role(rv.event_id, 'organizer')
    )
  );

-- CRITICAL RULE:
-- 1. Judges see ONLY their OWN evaluations (NEVER peer rows, even after reveal!).
-- 2. Organizers see ONLY submitted/revision rows AND ONLY AFTER official reveal!
-- 3. Drafts are NEVER visible to organizers.
create policy evaluations_select_strict_blind on public.evaluations
  for select using (
    judge_id = auth.uid()
    or (
      public.has_event_role(event_id, 'organizer')
      and status <> 'In Progress'
      and public.is_event_revealed(event_id)
    )
  );

create policy evaluations_insert_assigned_judge on public.evaluations
  for insert with check (
    judge_id = auth.uid()
    and public.is_assigned_judge(submission_id)
  );

-- Judge can update only own non-submitted draft/revision_requested evaluation
create policy evaluations_update_judge_editable on public.evaluations
  for update using (
    judge_id = auth.uid()
    and status in ('In Progress', 'Revision Requested')
    and public.is_assigned_judge(submission_id)
  )
  with check (judge_id = auth.uid());

-- Organizer can ONLY flip status to Revision Requested (NEVER alter scores!)
create policy evaluations_update_org_request_revision on public.evaluations
  for update using (
    public.has_event_role(event_id, 'organizer')
    and status = 'Submitted'
    and public.is_event_revealed(event_id)
  )
  with check (
    public.has_event_role(event_id, 'organizer')
    and status = 'Revision Requested'
  );

-- Mirror exact same blind rules on evaluation_scores!
create policy eval_scores_select_strict_blind on public.evaluation_scores
  for select using (
    exists (
      select 1 from public.evaluations e
      where e.id = evaluation_id
        and (
          e.judge_id = auth.uid()
          or (
            public.has_event_role(e.event_id, 'organizer')
            and e.status <> 'In Progress'
            and public.is_event_revealed(e.event_id)
          )
        )
    )
  );

create policy eval_scores_write_own_judge on public.evaluation_scores
  for all using (
    exists (
      select 1 from public.evaluations e
      where e.id = evaluation_id
        and e.judge_id = auth.uid()
        and e.status in ('In Progress', 'Revision Requested')
    )
  )
  with check (
    exists (
      select 1 from public.evaluations e
      where e.id = evaluation_id
        and e.judge_id = auth.uid()
        and e.status in ('In Progress', 'Revision Requested')
    )
  );

create policy eval_revisions_select_owner_or_org on public.evaluation_revisions
  for select using (
    exists (
      select 1 from public.evaluations e
      where e.id = evaluation_id
        and (
          e.judge_id = auth.uid()
          or (public.has_event_role(e.event_id, 'organizer') and public.is_event_revealed(e.event_id))
        )
    )
  );

-- Pre-reveal safe aggregate progress RPC (NO scores, NO comments, NO tie hints!)
create or replace function public.get_judging_progress_counts(p_event_id uuid)
returns table (
  submission_id uuid,
  assigned_count bigint,
  submitted_count bigint,
  in_progress_count bigint,
  conflict_count bigint
)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.has_event_role(p_event_id, 'organizer') then
    raise exception 'FORBIDDEN';
  end if;

  return query
  select
    s.id as submission_id,
    count(ja.id) filter (where ja.conflict_state <> 'Declared') as assigned_count,
    count(ja.id) filter (where ja.conflict_state <> 'Declared' and ja.status = 'Submitted') as submitted_count,
    count(ja.id) filter (where ja.conflict_state <> 'Declared' and ja.status = 'In Progress') as in_progress_count,
    count(ja.id) filter (where ja.conflict_state = 'Declared') as conflict_count
  from public.submissions s
  left join public.judge_assignments ja on ja.submission_id = s.id
  where s.event_id = p_event_id
    and s.status <> 'Draft'
  group by s.id;
end;
$$;
