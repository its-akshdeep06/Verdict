-- VERDICT RLS & Security Negative Test Suite (pgTAP-free SQL assertions for `supabase test db` / psql)
-- Runs inside BEGIN ... ROLLBACK so zero test records persist.

begin;

-- 1. Verify RLS is ENABLED on EVERY application table
do $$
declare
  r record;
  v_missing int := 0;
begin
  for r in
    select tablename, rowsecurity
    from pg_tables
    where schemaname = 'public'
      and tablename in (
        'profiles','events','event_schedules','event_rules','event_tracks',
        'event_memberships','event_invitations','announcements','audit_logs','notifications',
        'teams','team_members','team_join_codes','team_invitations',
        'submissions','submission_files','submission_receipts',
        'judge_profiles','judge_assignments','rubric_versions','rubric_criteria',
        'evaluations','evaluation_scores','evaluation_revisions',
        'tie_break_rounds','tie_break_entries','tie_break_assignments','tie_break_scores',
        'evaluation_exceptions','insight_notes','awards','publication_snapshots'
      )
  loop
    if not r.rowsecurity then
      raise notice 'FAIL: RLS disabled on table public.%', r.tablename;
      v_missing := v_missing + 1;
    end if;
  end loop;
  if v_missing > 0 then
    raise exception 'RLS verification failed: % table(s) missing RLS', v_missing;
  end if;
  raise notice 'PASS: All 32 application tables have RLS enabled.';
end;
$$;

-- 2. Verify submission-files Storage bucket is PRIVATE (public = false)
do $$
declare
  v_public boolean;
begin
  select public into v_public from storage.buckets where id = 'submission-files';
  if v_public is distinct from false then
    raise exception 'FAIL: submission-files bucket must be private (public=false)';
  end if;
  raise notice 'PASS: submission-files bucket is strictly private.';
end;
$$;

-- 3. Verify all security-critical RPCs exist
do $$
declare
  v_fn text;
  v_missing int := 0;
begin
  foreach v_fn in array array[
    'create_team_atomic',
    'join_team_by_code_atomic',
    'leave_team_with_succession',
    'rotate_team_join_code_atomic',
    'accept_event_invitation_atomic',
    'accept_team_invitation_atomic',
    'submit_submission_atomic',
    'reopen_submission_atomic',
    'submit_evaluation_atomic',
    'authorize_evaluation_revision_atomic',
    'get_judging_progress_counts',
    'publish_event_results_atomic',
    'start_result_correction_atomic'
  ]
  loop
    if not exists (
      select 1 from pg_proc p
      join pg_namespace n on n.oid = p.pronamespace
      where n.nspname = 'public' and p.proname = v_fn
    ) then
      raise notice 'FAIL: Missing RPC public.%', v_fn;
      v_missing := v_missing + 1;
    end if;
  end loop;
  if v_missing > 0 then
    raise exception 'RPC verification failed: % missing RPC(s)', v_missing;
  end if;
  raise notice 'PASS: All 13 transactional RPCs exist.';
end;
$$;

-- 4. Verify strict unique invariants exist
do $$
begin
  if not exists (
    select 1 from pg_indexes
    where schemaname = 'public' and indexname = 'idx_unique_active_team_member_per_event'
  ) then
    raise exception 'FAIL: Missing partial unique index idx_unique_active_team_member_per_event';
  end if;
  raise notice 'PASS: Partial unique team membership invariant index present.';
end;
$$;

-- 5. Verify blind-review policy on evaluations never allows judge peer SELECT
do $$
declare
  v_qual text;
begin
  select qual into v_qual
  from pg_policies
  where schemaname = 'public' and tablename = 'evaluations' and policyname = 'evaluations_select_strict_blind';
  if v_qual is null or v_qual not like '%is_event_revealed%' or v_qual not like '%judge_id%' then
    raise exception 'FAIL: Blind-review policy evaluations_select_strict_blind missing or malformed: %', v_qual;
  end if;
  raise notice 'PASS: evaluations_select_strict_blind enforces judge-own + organizer-post-reveal.';
end;
$$;

-- 6. Verify audit_logs append-only trigger exists
do $$
begin
  if not exists (
    select 1 from pg_trigger where tgname = 'trg_audit_no_update_delete'
  ) then
    raise exception 'FAIL: Missing trigger trg_audit_no_update_delete';
  end if;
  raise notice 'PASS: audit_logs append-only trigger verified.';
end;
$$;

-- 7. Verify publication_snapshots immutability trigger exists
do $$
begin
  if not exists (
    select 1 from pg_trigger where tgname = 'trg_snapshot_immutable'
  ) then
    raise exception 'FAIL: Missing trigger trg_snapshot_immutable';
  end if;
  raise notice 'PASS: publication_snapshots immutability trigger verified.';
end;
$$;

rollback;
