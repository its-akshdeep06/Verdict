-- VERDICT Migration 009: Atomic event creation
-- The public RPC is deliberately narrow: it requires a verified authenticated user,
-- creates only a private Draft event, and grants the creator organizer membership.

create or replace function public.create_event_with_setup(p_payload jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_user_id uuid := auth.uid();
  v_user_email text;
  v_name text := btrim(coalesce(p_payload->>'name', ''));
  v_tagline text := btrim(coalesce(p_payload->>'tagline', ''));
  v_org text := btrim(coalesce(p_payload->>'organizerOrg', ''));
  v_slug text;
  v_docket text;
  v_event_id uuid;
  v_track jsonb;
  v_schedule jsonb := p_payload->'schedule';
  v_rules jsonb := p_payload->'rules';
begin
  if v_user_id is null then raise exception 'UNAUTHORIZED: Sign in to create an event.'; end if;
  select email into v_user_email from auth.users
  where id = v_user_id and email_confirmed_at is not null;
  if v_user_email is null then raise exception 'FORBIDDEN: Verify your email before creating an event.'; end if;
  if length(v_name) < 3 or length(v_name) > 120 then raise exception 'VALIDATION_ERROR: Event title must be between 3 and 120 characters.'; end if;
  if length(v_tagline) < 5 or length(v_tagline) > 180 then raise exception 'VALIDATION_ERROR: Add a tagline between 5 and 180 characters.'; end if;
  if jsonb_typeof(p_payload->'tracks') is distinct from 'array'
     or jsonb_array_length(p_payload->'tracks') < 1 or jsonb_array_length(p_payload->'tracks') > 20 then
    raise exception 'VALIDATION_ERROR: Add between 1 and 20 event tracks.';
  end if;
  if exists (select 1 from jsonb_array_elements(p_payload->'tracks') t
    where length(btrim(coalesce(t->>'name',''))) < 2 or length(coalesce(t->>'name','')) > 100) then
    raise exception 'VALIDATION_ERROR: Every track needs a valid name.';
  end if;
  if exists (select 1 from jsonb_array_elements(p_payload->'tracks') t
    group by lower(btrim(t->>'name')) having count(*) > 1) then
    raise exception 'VALIDATION_ERROR: Track names must be unique.';
  end if;
  if coalesce((v_rules->>'minTeamSize')::int,1) < 1
     or coalesce((v_rules->>'maxTeamSize')::int,4) < coalesce((v_rules->>'minTeamSize')::int,1)
     or coalesce((v_rules->>'maxTeamSize')::int,4) > 20
     or coalesce((v_rules->>'judgesRequiredPerProject')::int,3) not between 1 and 10
     or coalesce((v_rules->>'scoreScaleMax')::int,10) not between 5 and 100 then
    raise exception 'VALIDATION_ERROR: Team size or judging settings are outside allowed limits.';
  end if;
  if (v_schedule->>'registrationOpensAt')::timestamptz >= (v_schedule->>'registrationClosesAt')::timestamptz
     or (v_schedule->>'eventStartsAt')::timestamptz >= (v_schedule->>'eventEndsAt')::timestamptz
     or (v_schedule->>'submissionOpensAt')::timestamptz >= (v_schedule->>'submissionClosesAt')::timestamptz
     or (v_schedule->>'judgingStartsAt')::timestamptz >= (v_schedule->>'judgingClosesAt')::timestamptz
     or (v_schedule->>'registrationClosesAt')::timestamptz > (v_schedule->>'eventStartsAt')::timestamptz
     or (v_schedule->>'eventStartsAt')::timestamptz > (v_schedule->>'submissionClosesAt')::timestamptz
     or (v_schedule->>'submissionClosesAt')::timestamptz > (v_schedule->>'judgingStartsAt')::timestamptz
     or (v_schedule->>'judgingClosesAt')::timestamptz > (v_schedule->>'resultsAnnouncementAt')::timestamptz then
    raise exception 'VALIDATION_ERROR: Event milestones must follow a valid chronological order.';
  end if;

  v_slug := trim(both '-' from regexp_replace(lower(v_name), '[^a-z0-9]+', '-', 'g'));
  v_slug := left(v_slug,48) || '-' || lower(substr(encode(gen_random_bytes(4),'hex'),1,6));
  v_docket := 'VERDICT-' || upper(substr(encode(gen_random_bytes(4),'hex'),1,6));

  insert into public.events(slug,docket_code,name,tagline,description,organizer_org,location,format,status,featured,is_public,iana_timezone,contact_email)
  values(v_slug,v_docket,v_name,v_tagline,coalesce(p_payload->>'description',''),v_org,
    coalesce(p_payload->>'location',''),coalesce(p_payload->>'format','Hybrid'),'Draft',false,false,
    coalesce(p_payload->>'timezone','Asia/Kolkata'),coalesce(p_payload->>'contactEmail',v_user_email))
  returning id into v_event_id;

  insert into public.event_memberships(event_id,user_id,role,status) values(v_event_id,v_user_id,'organizer','active');
  insert into public.event_schedules(event_id,registration_opens_at,registration_closes_at,team_formation_closes_at,event_starts_at,event_ends_at,submission_opens_at,submission_closes_at,judging_starts_at,judging_closes_at,results_announcement_at)
  values(v_event_id,(v_schedule->>'registrationOpensAt')::timestamptz,(v_schedule->>'registrationClosesAt')::timestamptz,
    (v_schedule->>'teamFormationClosesAt')::timestamptz,(v_schedule->>'eventStartsAt')::timestamptz,
    (v_schedule->>'eventEndsAt')::timestamptz,(v_schedule->>'submissionOpensAt')::timestamptz,
    (v_schedule->>'submissionClosesAt')::timestamptz,(v_schedule->>'judgingStartsAt')::timestamptz,
    (v_schedule->>'judgingClosesAt')::timestamptz,(v_schedule->>'resultsAnnouncementAt')::timestamptz);

  insert into public.event_rules(event_id,eligibility,solo_allowed,min_team_size,max_team_size,judges_required_per_project,score_scale_max)
  values(v_event_id,coalesce(p_payload->>'eligibility',''),coalesce((v_rules->>'soloAllowed')::boolean,true),
    coalesce((v_rules->>'minTeamSize')::int,1),coalesce((v_rules->>'maxTeamSize')::int,4),
    coalesce((v_rules->>'judgesRequiredPerProject')::int,3),coalesce((v_rules->>'scoreScaleMax')::int,10));

  for v_track in select value from jsonb_array_elements(p_payload->'tracks') loop
    insert into public.event_tracks(event_id,name,description,position)
    values(v_event_id,btrim(v_track->>'name'),coalesce(v_track->>'description',''),coalesce((v_track->>'position')::int,1));
  end loop;

  insert into public.rubric_versions(event_id,version_number,status,created_by) values(v_event_id,1,'active',v_user_id);
  insert into public.rubric_criteria(rubric_version_id,position,name,description,weight,max_score,required_comment)
  select rv.id,c.position,c.name,c.description,c.weight,c.max_score,true
  from public.rubric_versions rv cross join (values
    (1,'Innovation','Originality and novelty of the proposed solution.',25::numeric,coalesce((v_rules->>'scoreScaleMax')::int,10)),
    (2,'Technical Execution','Quality, reliability, and implementation depth.',25::numeric,coalesce((v_rules->>'scoreScaleMax')::int,10)),
    (3,'Impact','Relevance and potential value of the solution.',25::numeric,coalesce((v_rules->>'scoreScaleMax')::int,10)),
    (4,'Presentation','Clarity of the problem, solution, and demonstration.',25::numeric,coalesce((v_rules->>'scoreScaleMax')::int,10))
  ) c(position,name,description,weight,max_score)
  where rv.event_id=v_event_id and rv.version_number=1;

  insert into public.audit_logs(event_id,actor_user_id,actor_role,action,entity_type,entity_id,new_value)
  values(v_event_id,v_user_id,'organizer','event.created','event',v_event_id::text,
    jsonb_build_object('name',v_name,'status','Draft','is_public',false));

  return jsonb_build_object('id',v_event_id,'slug',v_slug,'docketCode',v_docket,'name',v_name,'status','Draft');
end;
$$;

revoke all on function public.create_event_with_setup(jsonb) from public, anon;
grant execute on function public.create_event_with_setup(jsonb) to authenticated;
