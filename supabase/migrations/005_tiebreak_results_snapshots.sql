-- VERDICT Migration 005: Separate Tie-Break Rounds, Exceptions, Publication Snapshots & Corrections

create table if not exists public.tie_break_rounds (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  status text not null default 'open' check (status in ('open', 'completed', 'cancelled')),
  tied_score numeric(10,6) not null,
  reason text,
  initiated_by uuid not null references auth.users(id),
  initiated_at timestamptz not null default now(),
  completed_at timestamptz,
  outcome_summary text
);

alter table public.tie_break_rounds enable row level security;

create table if not exists public.tie_break_entries (
  id uuid primary key default gen_random_uuid(),
  round_id uuid not null references public.tie_break_rounds(id) on delete cascade,
  submission_id uuid not null references public.submissions(id) on delete cascade,
  unique (round_id, submission_id)
);

alter table public.tie_break_entries enable row level security;

create table if not exists public.tie_break_assignments (
  id uuid primary key default gen_random_uuid(),
  round_id uuid not null references public.tie_break_rounds(id) on delete cascade,
  judge_id uuid not null references auth.users(id) on delete cascade,
  assigned_by uuid not null references auth.users(id),
  assigned_at timestamptz not null default now(),
  unique (round_id, judge_id)
);

alter table public.tie_break_assignments enable row level security;

-- Dedicated single tie-break score per judge per tied submission (separate from original evaluations)
create table if not exists public.tie_break_scores (
  id uuid primary key default gen_random_uuid(),
  round_id uuid not null references public.tie_break_rounds(id) on delete cascade,
  submission_id uuid not null references public.submissions(id) on delete cascade,
  judge_id uuid not null references auth.users(id) on delete cascade,
  score numeric(6,2) not null check (score >= 0 and score <= 100),
  comment text not null,
  submitted_at timestamptz not null default now(),
  unique (round_id, submission_id, judge_id)
);

alter table public.tie_break_scores enable row level security;

create table if not exists public.evaluation_exceptions (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  submission_id uuid not null references public.submissions(id) on delete cascade,
  reason text not null,
  approved_by uuid not null references auth.users(id),
  approved_at timestamptz not null default now()
);

alter table public.evaluation_exceptions enable row level security;

create table if not exists public.insight_notes (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  submission_id uuid not null references public.submissions(id) on delete cascade,
  author_id uuid not null references auth.users(id),
  note text not null,
  created_at timestamptz not null default now()
);

alter table public.insight_notes enable row level security;

create table if not exists public.awards (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  submission_id uuid not null references public.submissions(id) on delete cascade,
  label text not null,
  unique (event_id, submission_id, label)
);

alter table public.awards enable row level security;

-- Immutable approved publication snapshots (previous snapshots preserved across corrections!)
create table if not exists public.publication_snapshots (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  version_number int not null,
  status text not null check (status in ('published', 'superseded', 'unpublished_for_correction')),
  published_by uuid not null references auth.users(id),
  published_at timestamptz not null default now(),
  correction_reason text,
  unpublished_at timestamptz,
  payload jsonb not null,
  unique (event_id, version_number)
);

alter table public.publication_snapshots enable row level security;

-- Prevent payload edits on immutable publication snapshots (only status/reason/unpublished_at transition allowed)
create or replace function public.protect_publication_snapshot_payload()
returns trigger
language plpgsql
as $$
begin
  if tg_op = 'DELETE' then
    raise exception 'IMMUTABLE: publication_snapshots cannot be deleted';
  end if;
  if new.payload is distinct from old.payload or new.published_at is distinct from old.published_at then
    raise exception 'IMMUTABLE: Snapshot payload and timestamp cannot be overwritten; publish a new version instead';
  end if;
  return new;
end;
$$;

drop trigger if exists trg_snapshot_immutable on public.publication_snapshots;
create trigger trg_snapshot_immutable
  before update or delete on public.publication_snapshots
  for each row execute function public.protect_publication_snapshot_payload();

-- =====================================================================
-- RLS POLICIES
-- =====================================================================
create policy tb_rounds_manage_org on public.tie_break_rounds
  for all using (public.has_event_role(event_id, 'organizer'))
  with check (public.has_event_role(event_id, 'organizer'));

create policy tb_rounds_select_assigned_judge on public.tie_break_rounds
  for select using (
    exists (
      select 1 from public.tie_break_assignments tba
      where tba.round_id = tie_break_rounds.id and tba.judge_id = auth.uid()
    )
  );

create policy tb_entries_select_org_or_assigned on public.tie_break_entries
  for select using (
    exists (
      select 1 from public.tie_break_rounds r
      where r.id = round_id
        and (
          public.has_event_role(r.event_id, 'organizer')
          or exists (
            select 1 from public.tie_break_assignments tba
            where tba.round_id = r.id and tba.judge_id = auth.uid()
          )
        )
    )
  );
create policy tb_entries_manage_org on public.tie_break_entries
  for all using (
    exists (select 1 from public.tie_break_rounds r where r.id = round_id and public.has_event_role(r.event_id, 'organizer'))
  )
  with check (
    exists (select 1 from public.tie_break_rounds r where r.id = round_id and public.has_event_role(r.event_id, 'organizer'))
  );

create policy tb_assignments_select_own_or_org on public.tie_break_assignments
  for select using (
    judge_id = auth.uid()
    or exists (select 1 from public.tie_break_rounds r where r.id = round_id and public.has_event_role(r.event_id, 'organizer'))
  );
create policy tb_assignments_manage_org on public.tie_break_assignments
  for all using (
    exists (select 1 from public.tie_break_rounds r where r.id = round_id and public.has_event_role(r.event_id, 'organizer'))
  )
  with check (
    exists (select 1 from public.tie_break_rounds r where r.id = round_id and public.has_event_role(r.event_id, 'organizer'))
  );

-- CRITICAL: Judges NEVER see peer tie-break scores!
create policy tb_scores_select_own_or_org on public.tie_break_scores
  for select using (
    judge_id = auth.uid()
    or exists (
      select 1 from public.tie_break_rounds r
      where r.id = round_id
        and public.has_event_role(r.event_id, 'organizer')
        and public.is_event_revealed(r.event_id)
    )
  );

create policy tb_scores_insert_assigned_judge on public.tie_break_scores
  for insert with check (
    judge_id = auth.uid()
    and exists (
      select 1 from public.tie_break_rounds r
      join public.tie_break_assignments tba on tba.round_id = r.id and tba.judge_id = auth.uid()
      join public.tie_break_entries tbe on tbe.round_id = r.id and tbe.submission_id = tie_break_scores.submission_id
      where r.id = round_id and r.status = 'open'
    )
  );

create policy eval_exceptions_manage_org on public.evaluation_exceptions
  for all using (public.has_event_role(event_id, 'organizer'))
  with check (public.has_event_role(event_id, 'organizer'));

create policy insight_notes_manage_org on public.insight_notes
  for all using (public.has_event_role(event_id, 'organizer'))
  with check (public.has_event_role(event_id, 'organizer') and author_id = auth.uid());

create policy awards_manage_org on public.awards
  for all using (public.has_event_role(event_id, 'organizer'))
  with check (public.has_event_role(event_id, 'organizer'));

-- Public sees ONLY the currently published immutable snapshot!
create policy snapshots_select_public_published on public.publication_snapshots
  for select using (
    status = 'published'
    or public.has_event_role(event_id, 'organizer')
  );

create policy snapshots_manage_org on public.publication_snapshots
  for insert with check (
    public.has_event_role(event_id, 'organizer') and published_by = auth.uid()
  );

create policy snapshots_update_status_org on public.publication_snapshots
  for update using (public.has_event_role(event_id, 'organizer'))
  with check (public.has_event_role(event_id, 'organizer'));
