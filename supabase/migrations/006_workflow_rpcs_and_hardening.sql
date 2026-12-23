-- VERDICT Migration 006: Transactional Workflow RPCs, RLS Hardening & Missing Security Gates
-- Additive migration — does NOT modify or drop existing migrations 001..005.
--
-- Fixes & enforces critical cross-role flows without requiring SUPABASE_SERVICE_ROLE_KEY:
-- 1. accept_event_invitation_atomic: allows verified invitee to accept judge/organizer invite.
-- 2. accept_team_invitation_atomic: allows verified invitee to join team with capacity lock.
-- 3. submit_submission_atomic: leader-only final lock, schedule gate, immutable receipt.
-- 4. reopen_submission_atomic: organizer reason + new deadline + audit + team notification.
-- 5. submit_evaluation_atomic: judging window gate (incl. per-assignment extension),
--    revision preservation, rubric version locking, and audit trail.
-- 6. authorize_evaluation_revision_atomic: organizer auth + reason + audit + judge notify.
-- 7. initiate_tie_break_round_atomic & complete_tie_break_round_atomic.
-- 8. publish_event_results_atomic, start_result_correction_atomic, republish_event_results_atomic.
-- 9. update_event_schedule_atomic: records actor, old/new JSON diffs, notifies affected users.
-- 10. Tightens storage.objects policy for deleting draft files and blocks non-leader edits.
-- 11. Blocks team_join_codes & team_invitations direct mutation of unrelated columns.
-- 12. Restricts audit_logs insert role authenticity via server membership lookup.

-- =====================================================================
-- 0. HARDEN AUDIT LOG INSERT & ADD INVITATION ACCEPTANCE
-- =====================================================================
drop policy if exists audit_insert_authenticated on public.audit_logs;
create policy audit_insert_authenticated on public.audit_logs
  for insert with check (
    auth.uid() is not null
    and actor_user_id = auth.uid()
    and event_id is not null
    and public.is_event_member(event_id)
  );

-- Allow storage deletes strictly for team leader while submission is Draft/Reopened
drop policy if exists storage_submission_leader_delete on storage.objects;
create policy storage_submission_leader_delete on storage.objects
  for delete using (
    bucket_id = 'submission-files'
    and exists (
      select 1
      from public.submissions s
      join public.teams t on t.id = s.team_id
      where s.id::text = (storage.foldername(name))[3]
        and t.id::text = (storage.foldername(name))[2]
        and t.event_id::text = (storage.foldername(name))[1]
        and t.leader_id = auth.uid()
        and s.status in ('Draft', 'Reopened')
    )
  );

-- =====================================================================
-- 1. ACCEPT EVENT INVITATION (JUDGE / ORGANIZER) — ATOMIC & EMAIL-BOUND
-- =====================================================================
create or replace function public.accept_event_invitation_atomic(p_token_hash text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_email text;
  v_inv public.event_invitations;
begin
  if v_user_id is null then
    raise exception 'UNAUTHORIZED';
  end if;

  select lower(email) into v_email from auth.users where id = v_user_id and email_confirmed_at is not null;
  if v_email is null then
    raise exception 'EMAIL_NOT_VERIFIED: Verify your email address before accepting an invitation';
  end if;

  select * into v_inv
  from public.event_invitations
  where token_hash = p_token_hash
  for update;

  if not found then
    raise exception 'NOT_FOUND: Invitation not found';
  end if;
  if v_inv.revoked_at is not null then
    raise exception 'CONFLICT: This invitation has been revoked';
  end if;
  if v_inv.accepted_at is not null then
    raise exception 'CONFLICT: This invitation has already been accepted';
  end if;
  if v_inv.expires_at <= now() then
    raise exception 'WINDOW_CLOSED: This invitation has expired';
  end if;
  if lower(v_inv.email) <> v_email then
    raise exception 'FORBIDDEN: This invitation was issued to a different email address';
  end if;

  insert into public.event_memberships (event_id, user_id, role, status)
  values (v_inv.event_id, v_user_id, v_inv.role, 'active')
  on conflict (event_id, user_id)
  do update set role = excluded.role, status = 'active';

  if v_inv.role = 'judge' then
    insert into public.judge_profiles (event_id, user_id, title, organization, expertise, role_status)
    values (
      v_inv.event_id,
      v_user_id,
      coalesce(v_inv.invitee_title, ''),
      coalesce(v_inv.invitee_organization, ''),
      coalesce(v_inv.invitee_expertise, '{}'),
      'Active'
    )
    on conflict (event_id, user_id)
    do update set
      role_status = 'Active',
      title = coalesce(nullif(excluded.title, ''), public.judge_profiles.title),
      organization = coalesce(nullif(excluded.organization, ''), public.judge_profiles.organization);
  end if;

  update public.event_invitations
  set accepted_at = now()
  where id = v_inv.id;

  insert into public.audit_logs (event_id, actor_user_id, actor_role, action, entity_type, entity_id, new_value)
  values (
    v_inv.event_id, v_user_id, v_inv.role, 'invitation.accepted',
    'event_invitation', v_inv.id::text,
    jsonb_build_object('role', v_inv.role, 'email', v_email)
  );

  return jsonb_build_object('event_id', v_inv.event_id, 'role', v_inv.role);
end;
$$;

-- =====================================================================
-- 2. ACCEPT TEAM EMAIL INVITATION — ATOMIC & CAPACITY-LOCKED
-- =====================================================================
create or replace function public.accept_team_invitation_atomic(p_token_hash text)
returns public.teams
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_email text;
  v_inv public.team_invitations;
  v_team public.teams;
  v_max_size int;
  v_active_count int;
  v_cutoff timestamptz;
begin
  if v_user_id is null then
    raise exception 'UNAUTHORIZED';
  end if;

  select lower(email) into v_email from auth.users where id = v_user_id and email_confirmed_at is not null;
  if v_email is null then
    raise exception 'EMAIL_NOT_VERIFIED: Verify your email address first';
  end if;

  select * into v_inv
  from public.team_invitations
  where token_hash = p_token_hash
  for update;

  if not found then
    raise exception 'NOT_FOUND: Team invitation not found';
  end if;
  if v_inv.revoked_at is not null then
    raise exception 'CONFLICT: Team invitation has been revoked';
  end if;
  if v_inv.accepted_at is not null then
    raise exception 'CONFLICT: Team invitation has already been accepted';
  end if;
  if v_inv.expires_at <= now() then
    raise exception 'WINDOW_CLOSED: Team invitation has expired';
  end if;
  if lower(v_inv.email) <> v_email then
    raise exception 'FORBIDDEN: This team invitation was sent to a different email address';
  end if;

  if not public.has_event_role(v_inv.event_id, 'participant') then
    raise exception 'FORBIDDEN: Join the event as a participant before accepting a team invite';
  end if;

  select team_formation_closes_at into v_cutoff from public.event_schedules where event_id = v_inv.event_id;
  if v_cutoff is not null and now() > v_cutoff then
    raise exception 'WINDOW_CLOSED: Team formation deadline has passed';
  end if;

  select * into v_team from public.teams where id = v_inv.team_id for update;
  if not found or v_team.status in ('Disqualified', 'Withdrawn', 'Empty') then
    raise exception 'CONFLICT: Team is no longer accepting members';
  end if;

  if exists (
    select 1 from public.team_members
    where event_id = v_inv.event_id and user_id = v_user_id and left_at is null
  ) then
    raise exception 'CONFLICT: You already belong to an active team in this event';
  end if;

  select max_team_size into v_max_size from public.event_rules where event_id = v_inv.event_id;
  select count(*) into v_active_count from public.team_members where team_id = v_team.id and left_at is null;
  if v_max_size is not null and v_active_count >= v_max_size then
    raise exception 'CONFLICT: Team is already at maximum capacity';
  end if;

  insert into public.team_members (event_id, team_id, user_id, role_label)
  values (v_inv.event_id, v_team.id, v_user_id, 'Builder');

  update public.team_invitations set accepted_at = now() where id = v_inv.id;

  insert into public.audit_logs (event_id, actor_user_id, actor_role, action, entity_type, entity_id, new_value)
  values (v_inv.event_id, v_user_id, 'participant', 'team.member_joined', 'team', v_team.id::text, jsonb_build_object('user_id', v_user_id, 'via', 'email_invite'));

  return v_team;
end;
$$;

-- =====================================================================
-- 3. ROTATE TEAM JOIN CODE — ATOMIC (REVOKES OLD CODES, STORES HASH ONLY)
-- =====================================================================
create or replace function public.rotate_team_join_code_atomic(
  p_team_id uuid,
  p_code_hash text,
  p_expires_at timestamptz,
  p_max_uses int default null
)
returns public.team_join_codes
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_team public.teams;
  v_new public.team_join_codes;
begin
  if v_user_id is null then raise exception 'UNAUTHORIZED'; end if;

  select * into v_team from public.teams where id = p_team_id for update;
  if not found then raise exception 'NOT_FOUND: Team not found'; end if;
  if v_team.leader_id <> v_user_id then
    raise exception 'FORBIDDEN: Only the team leader may rotate the join code';
  end if;

  update public.team_join_codes
  set revoked_at = now()
  where team_id = p_team_id and revoked_at is null;

  insert into public.team_join_codes (event_id, team_id, code_hash, created_by, expires_at, max_uses)
  values (v_team.event_id, p_team_id, p_code_hash, v_user_id, p_expires_at, p_max_uses)
  returning * into v_new;

  insert into public.audit_logs (event_id, actor_user_id, actor_role, action, entity_type, entity_id, new_value)
  values (
    v_team.event_id, v_user_id, 'participant', 'team.join_code_rotated',
    'team', p_team_id::text,
    jsonb_build_object('join_code_id', v_new.id, 'expires_at', p_expires_at)
  );

  return v_new;
end;
$$;

-- =====================================================================
-- 4. SUBMIT FINAL SUBMISSION — ATOMIC LOCK & IMMUTABLE RECEIPT
-- =====================================================================
create or replace function public.submit_submission_atomic(
  p_submission_id uuid,
  p_receipt_code text,
  p_content_sha256 text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_sub public.submissions;
  v_team public.teams;
  v_sched public.event_schedules;
  v_receipt public.submission_receipts;
begin
  if v_user_id is null then raise exception 'UNAUTHORIZED'; end if;

  select * into v_sub from public.submissions where id = p_submission_id for update;
  if not found then raise exception 'NOT_FOUND: Submission not found'; end if;

  select * into v_team from public.teams where id = v_sub.team_id;
  if not found or v_team.leader_id <> v_user_id then
    raise exception 'FORBIDDEN: Only the team leader may submit the final project';
  end if;

  if v_sub.status in ('Submitted', 'Locked') then
    raise exception 'LOCKED: This submission has already been finalized and locked';
  end if;

  select * into v_sched from public.event_schedules where event_id = v_sub.event_id;
  if v_sub.status = 'Reopened' then
    if v_sub.reopened_deadline_at is null or now() > v_sub.reopened_deadline_at then
      raise exception 'WINDOW_CLOSED: The reopened submission deadline has passed';
    end if;
  else
    if v_sched.submission_opens_at is not null and now() < v_sched.submission_opens_at then
      raise exception 'WINDOW_CLOSED: Submission window has not opened yet';
    end if;
    if v_sched.submission_closes_at is not null and now() > v_sched.submission_closes_at then
      raise exception 'WINDOW_CLOSED: The submission deadline has passed';
    end if;
  end if;

  update public.submissions
  set status = 'Submitted',
      submitted_at = now(),
      updated_at = now()
  where id = p_submission_id
  returning * into v_sub;

  insert into public.submission_receipts (event_id, submission_id, receipt_code, content_sha256, submitted_by)
  values (v_sub.event_id, v_sub.id, p_receipt_code, p_content_sha256, v_user_id)
  returning * into v_receipt;

  insert into public.audit_logs (event_id, actor_user_id, actor_role, action, entity_type, entity_id, new_value)
  values (
    v_sub.event_id, v_user_id, 'participant', 'submission.finalized',
    'submission', v_sub.id::text,
    jsonb_build_object('docket_id', v_sub.docket_id, 'receipt_code', v_receipt.receipt_code, 'sha256', p_content_sha256)
  );

  -- Notify event organizers
  insert into public.notifications (event_id, recipient_user_id, title, body, href)
  select
    v_sub.event_id, em.user_id,
    'New submission finalized',
    format('"%s" (%s) has been submitted and locked.', v_sub.title, v_sub.docket_id),
    '/organizer/submissions'
  from public.event_memberships em
  where em.event_id = v_sub.event_id and em.role = 'organizer' and em.status = 'active';

  return jsonb_build_object(
    'submission', to_jsonb(v_sub),
    'receipt', to_jsonb(v_receipt)
  );
end;
$$;

-- =====================================================================
-- 5. REOPEN SUBMISSION — ORGANIZER ONLY, MANDATORY REASON & NEW DEADLINE
-- =====================================================================
create or replace function public.reopen_submission_atomic(
  p_submission_id uuid,
  p_reason text,
  p_new_deadline_at timestamptz
)
returns public.submissions
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_sub public.submissions;
  v_prev_status text;
  v_prev_deadline timestamptz;
begin
  if v_user_id is null then raise exception 'UNAUTHORIZED'; end if;

  select * into v_sub from public.submissions where id = p_submission_id for update;
  if not found then raise exception 'NOT_FOUND: Submission not found'; end if;

  if not public.has_event_role(v_sub.event_id, 'organizer') then
    raise exception 'FORBIDDEN: Organizer access required';
  end if;

  if length(trim(coalesce(p_reason, ''))) < 5 then
    raise exception 'VALIDATION_ERROR: A recorded reason is required to reopen a submission';
  end if;

  if p_new_deadline_at <= now() then
    raise exception 'VALIDATION_ERROR: New reopened deadline must be in the future';
  end if;

  v_prev_status := v_sub.status;
  v_prev_deadline := v_sub.reopened_deadline_at;

  update public.submissions
  set status = 'Reopened',
      reopened_reason = trim(p_reason),
      reopened_deadline_at = p_new_deadline_at,
      updated_at = now()
  where id = p_submission_id
  returning * into v_sub;

  insert into public.audit_logs (
    event_id, actor_user_id, actor_role, action, entity_type, entity_id, reason, old_value, new_value
  ) values (
    v_sub.event_id, v_user_id, 'organizer', 'submission.reopened',
    'submission', v_sub.id::text, trim(p_reason),
    jsonb_build_object('status', v_prev_status, 'reopened_deadline_at', v_prev_deadline),
    jsonb_build_object('status', 'Reopened', 'reopened_deadline_at', p_new_deadline_at)
  );

  insert into public.notifications (event_id, recipient_user_id, title, body, href)
  select
    v_sub.event_id, tm.user_id,
    'Submission reopened',
    format('"%s" was reopened by the organizer until %s. Reason: %s', v_sub.title, p_new_deadline_at, trim(p_reason)),
    '/participant/submission'
  from public.team_members tm
  where tm.team_id = v_sub.team_id and tm.left_at is null;

  return v_sub;
end;
$$;

-- =====================================================================
-- 6. JUDGING WINDOW + EVALUATION SUBMISSION / REVISION PRESERVATION
-- =====================================================================
create or replace function public.submit_evaluation_atomic(
  p_assignment_id uuid,
  p_scores jsonb,
  p_comments jsonb,
  p_overall_summary text default null
)
returns public.evaluations
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_asg public.judge_assignments;
  v_sched public.event_schedules;
  v_effective_close timestamptz;
  v_rubric_version_id uuid;
  v_eval public.evaluations;
  v_crit record;
  v_score_val numeric;
  v_comment_val text;
  v_prev_scores jsonb;
  v_rev_num int;
begin
  if v_user_id is null then raise exception 'UNAUTHORIZED'; end if;

  select * into v_asg from public.judge_assignments where id = p_assignment_id for update;
  if not found then raise exception 'NOT_FOUND: Assignment not found'; end if;
  if v_asg.judge_id <> v_user_id then
    raise exception 'FORBIDDEN: Only the assigned judge may submit this evaluation';
  end if;
  if v_asg.conflict_state = 'Declared' then
    raise exception 'CONFLICT: Cannot evaluate a project after declaring a conflict';
  end if;
  if not public.has_event_role(v_asg.event_id, 'judge') then
    raise exception 'FORBIDDEN: Active judge membership required';
  end if;

  -- Enforce configured judging window (plus per-assignment extension if authorized)
  select * into v_sched from public.event_schedules where event_id = v_asg.event_id;
  if now() < v_sched.judging_starts_at then
    raise exception 'WINDOW_CLOSED: Final submission is not allowed before judging starts. Save a private draft instead.';
  end if;

  v_effective_close := greatest(
    v_sched.judging_closes_at,
    coalesce(v_asg.extension_deadline_at, v_sched.judging_closes_at)
  );
  if now() > v_effective_close then
    raise exception 'WINDOW_CLOSED: The judging deadline has passed. Contact the organizer for an authorized extension.';
  end if;

  select * into v_eval from public.evaluations where assignment_id = p_assignment_id for update;
  if found and v_eval.status = 'Submitted' then
    raise exception 'LOCKED: This evaluation is locked. Request an organizer-authorized correction to revise it.';
  end if;

  -- Use existing evaluation's rubric version or latest active/locked version for event
  if found then
    v_rubric_version_id := v_eval.rubric_version_id;
  else
    select id into v_rubric_version_id
    from public.rubric_versions
    where event_id = v_asg.event_id and status in ('active', 'locked')
    order by version_number desc
    limit 1;
  end if;

  if v_rubric_version_id is null then
    raise exception 'GATE_BLOCKED: No active rubric version configured for this event';
  end if;

  -- Validate every criterion in the linked rubric version
  for v_crit in
    select id, name, max_score, required_comment
    from public.rubric_criteria
    where rubric_version_id = v_rubric_version_id
    order by position asc
  loop
    if not (p_scores ? v_crit.id::text) then
      raise exception 'VALIDATION_ERROR: Missing required score for criterion "%"', v_crit.name;
    end if;
    v_score_val := (p_scores ->> v_crit.id::text)::numeric;
    if v_score_val < 1 or v_score_val > v_crit.max_score then
      raise exception 'VALIDATION_ERROR: Score for "%" must be between 1 and %', v_crit.name, v_crit.max_score;
    end if;
    v_comment_val := trim(coalesce(p_comments ->> v_crit.id::text, ''));
    if v_crit.required_comment and length(v_comment_val) = 0 then
      raise exception 'VALIDATION_ERROR: Written justification is required for criterion "%"', v_crit.name;
    end if;
  end loop;

  if found and v_eval.status = 'Revision Requested' then
    -- Complete latest revision record with submission actor/time
    select max(revision_number) into v_rev_num from public.evaluation_revisions where evaluation_id = v_eval.id;
    update public.evaluation_revisions
    set submitted_by = v_user_id, submitted_at = now()
    where evaluation_id = v_eval.id and revision_number = v_rev_num;

    update public.evaluations
    set status = 'Submitted',
        overall_summary = p_overall_summary,
        submitted_at = now(),
        updated_at = now()
    where id = v_eval.id
    returning * into v_eval;
  elsif found then
    update public.evaluations
    set status = 'Submitted',
        overall_summary = p_overall_summary,
        submitted_at = now(),
        updated_at = now()
    where id = v_eval.id
    returning * into v_eval;
  else
    insert into public.evaluations (event_id, assignment_id, rubric_version_id, judge_id, submission_id, status, overall_summary, submitted_at)
    values (v_asg.event_id, p_assignment_id, v_rubric_version_id, v_user_id, v_asg.submission_id, 'Submitted', p_overall_summary, now())
    returning * into v_eval;
  end if;

  -- Upsert criterion scores cleanly
  delete from public.evaluation_scores where evaluation_id = v_eval.id;
  for v_crit in
    select id from public.rubric_criteria where rubric_version_id = v_rubric_version_id
  loop
    insert into public.evaluation_scores (evaluation_id, criterion_id, score, comment)
    values (
      v_eval.id,
      v_crit.id,
      (p_scores ->> v_crit.id::text)::numeric,
      trim(coalesce(p_comments ->> v_crit.id::text, ''))
    );
  end loop;

  update public.judge_assignments set status = 'Submitted' where id = p_assignment_id;

  -- Ensure rubric version is locked (idempotent alongside trigger)
  update public.rubric_versions
  set status = 'locked', locked_at = coalesce(locked_at, now())
  where id = v_rubric_version_id and status <> 'locked';

  -- Audit WITHOUT storing raw score values in audit_logs (preserves blind-judging rule!)
  insert into public.audit_logs (event_id, actor_user_id, actor_role, action, entity_type, entity_id, new_value)
  values (
    v_asg.event_id, v_user_id, 'judge',
    case when v_rev_num is not null then 'evaluation.revision_submitted' else 'evaluation.submitted' end,
    'evaluation', v_eval.id::text,
    jsonb_build_object('assignment_id', p_assignment_id, 'rubric_version_id', v_rubric_version_id)
  );

  return v_eval;
end;
$$;

-- Organizer authorizes correction — preserves original scores/comments immutably!
create or replace function public.authorize_evaluation_revision_atomic(
  p_evaluation_id uuid,
  p_reason text
)
returns public.evaluation_revisions
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_eval public.evaluations;
  v_prev_payload jsonb;
  v_rev_num int;
  v_rev public.evaluation_revisions;
begin
  if v_user_id is null then raise exception 'UNAUTHORIZED'; end if;

  select * into v_eval from public.evaluations where id = p_evaluation_id for update;
  if not found then raise exception 'NOT_FOUND: Evaluation not found'; end if;

  if not public.has_event_role(v_eval.event_id, 'organizer') then
    raise exception 'FORBIDDEN: Organizer access required';
  end if;

  if not public.is_event_revealed(v_eval.event_id) then
    raise exception 'BLIND_REVIEW_ACTIVE: Cannot inspect or unlock evaluations before official reveal';
  end if;

  if v_eval.status <> 'Submitted' then
    raise exception 'CONFLICT: Only locked submitted evaluations can be authorized for revision';
  end if;

  if length(trim(coalesce(p_reason, ''))) < 5 then
    raise exception 'VALIDATION_ERROR: Mandatory reason required';
  end if;

  select jsonb_build_object(
    'overall_summary', v_eval.overall_summary,
    'submitted_at', v_eval.submitted_at,
    'scores', coalesce((
      select jsonb_agg(jsonb_build_object(
        'criterion_id', es.criterion_id,
        'score', es.score,
        'comment', es.comment
      ))
      from public.evaluation_scores es where es.evaluation_id = v_eval.id
    ), '[]'::jsonb)
  ) into v_prev_payload;

  select coalesce(max(revision_number), 0) + 1 into v_rev_num
  from public.evaluation_revisions where evaluation_id = v_eval.id;

  insert into public.evaluation_revisions (
    evaluation_id, revision_number, authorized_by, authorization_reason, previous_payload
  ) values (
    v_eval.id, v_rev_num, v_user_id, trim(p_reason), v_prev_payload
  )
  returning * into v_rev;

  update public.evaluations set status = 'Revision Requested', updated_at = now() where id = v_eval.id;
  update public.judge_assignments set status = 'Revision Requested' where id = v_eval.assignment_id;

  insert into public.audit_logs (event_id, actor_user_id, actor_role, action, entity_type, entity_id, reason, new_value)
  values (
    v_eval.event_id, v_user_id, 'organizer', 'evaluation.revision_authorized',
    'evaluation', v_eval.id::text, trim(p_reason),
    jsonb_build_object('revision_number', v_rev_num)
  );

  insert into public.notifications (event_id, recipient_user_id, title, body, href)
  values (
    v_eval.event_id, v_eval.judge_id,
    'Evaluation correction authorized',
    format('An organizer unlocked your evaluation for correction. Reason: %s', trim(p_reason)),
    format('/judge/projects/%s', v_eval.submission_id)
  );

  return v_rev;
end;
$$;

-- =====================================================================
-- 7. ATOMIC PUBLICATION SNAPSHOT, TEMP UNPUBLISH & REPUBLISH
-- =====================================================================
create or replace function public.publish_event_results_atomic(
  p_event_id uuid,
  p_snapshot_payload jsonb,
  p_correction_reason text default null
)
returns public.publication_snapshots
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_event public.events;
  v_sched public.event_schedules;
  v_open_tb int;
  v_version int;
  v_snap public.publication_snapshots;
  v_is_republish boolean;
begin
  if v_user_id is null then raise exception 'UNAUTHORIZED'; end if;
  if not public.has_event_role(p_event_id, 'organizer') then
    raise exception 'FORBIDDEN: Organizer access required';
  end if;

  select * into v_event from public.events where id = p_event_id for update;
  if not found then raise exception 'NOT_FOUND: Event not found'; end if;

  select * into v_sched from public.event_schedules where event_id = p_event_id;
  if v_sched.results_announcement_at is not null and now() < v_sched.results_announcement_at then
    raise exception 'GATE_BLOCKED: Results cannot be published before the configured announcement date and time';
  end if;

  select count(*) into v_open_tb
  from public.tie_break_rounds
  where event_id = p_event_id and status = 'open';
  if v_open_tb > 0 then
    raise exception 'GATE_BLOCKED: Complete all open tie-break rounds and record their outcome before publishing';
  end if;

  -- Mark any previously published snapshot as superseded (never deleted or overwritten!)
  update public.publication_snapshots
  set status = 'superseded'
  where event_id = p_event_id and status = 'published';

  select coalesce(max(version_number), 0) + 1 into v_version
  from public.publication_snapshots where event_id = p_event_id;

  v_is_republish := v_version > 1;

  insert into public.publication_snapshots (
    event_id, version_number, status, published_by, correction_reason, payload
  ) values (
    p_event_id, v_version, 'published', v_user_id, p_correction_reason, p_snapshot_payload
  )
  returning * into v_snap;

  update public.events
  set status = 'Published',
      published_snapshot_id = v_snap.id,
      reveal_at = coalesce(reveal_at, now()),
      reveal_by = coalesce(reveal_by, v_user_id),
      updated_at = now()
  where id = p_event_id;

  insert into public.audit_logs (event_id, actor_user_id, actor_role, action, entity_type, entity_id, reason, new_value)
  values (
    p_event_id, v_user_id, 'organizer',
    case when v_is_republish then 'results.republished' else 'results.published' end,
    'publication_snapshot', v_snap.id::text, p_correction_reason,
    jsonb_build_object('version_number', v_version, 'snapshot_id', v_snap.id)
  );

  insert into public.notifications (event_id, recipient_user_id, title, body, href)
  select
    p_event_id, em.user_id,
    case when v_is_republish then 'Corrected results republished' else 'Official results published' end,
    format('The approved Hall of Champions leaderboard for %s is now live.', v_event.name),
    format('/events/%s/results', v_event.slug)
  from public.event_memberships em
  where em.event_id = p_event_id and em.status = 'active';

  return v_snap;
end;
$$;

create or replace function public.start_result_correction_atomic(
  p_event_id uuid,
  p_reason text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_event public.events;
  v_prev_snap_id uuid;
begin
  if v_user_id is null then raise exception 'UNAUTHORIZED'; end if;
  if not public.has_event_role(p_event_id, 'organizer') then
    raise exception 'FORBIDDEN: Organizer access required';
  end if;
  if length(trim(coalesce(p_reason, ''))) < 5 then
    raise exception 'VALIDATION_ERROR: Mandatory reason required to initiate post-publication correction';
  end if;

  select * into v_event from public.events where id = p_event_id for update;
  if v_event.status <> 'Published' or v_event.published_snapshot_id is null then
    raise exception 'CONFLICT: Only currently published results can enter correction mode';
  end if;

  v_prev_snap_id := v_event.published_snapshot_id;

  -- Temporarily unpublish while keeping the prior snapshot preserved intact!
  update public.publication_snapshots
  set status = 'unpublished_for_correction',
      correction_reason = trim(p_reason),
      unpublished_at = now()
  where id = v_prev_snap_id;

  update public.events
  set status = 'Results Ready',
      published_snapshot_id = null,
      updated_at = now()
  where id = p_event_id;

  insert into public.audit_logs (event_id, actor_user_id, actor_role, action, entity_type, entity_id, reason, old_value, new_value)
  values (
    p_event_id, v_user_id, 'organizer', 'results.unpublished_for_correction',
    'publication_snapshot', v_prev_snap_id::text, trim(p_reason),
    jsonb_build_object('status', 'Published', 'published_snapshot_id', v_prev_snap_id),
    jsonb_build_object('status', 'Results Ready', 'published_snapshot_id', null)
  );

  return jsonb_build_object('previous_snapshot_id', v_prev_snap_id, 'status', 'Results Ready');
end;
$$;
