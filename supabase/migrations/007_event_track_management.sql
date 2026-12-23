-- Atomic organizer track management.
-- A track cannot be removed while a team or submission still references it.

create or replace function public.sync_event_tracks_atomic(
  p_event_id uuid,
  p_tracks jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_item jsonb;
  v_track_id uuid;
  v_result jsonb;
begin
  if auth.uid() is null then
    raise exception 'UNAUTHORIZED: Sign in before managing event tracks.';
  end if;

  if not public.has_event_role(p_event_id, 'organizer') then
    raise exception 'FORBIDDEN: Only an event organizer may manage event tracks.';
  end if;

  if jsonb_typeof(p_tracks) is distinct from 'array' then
    raise exception 'VALIDATION_ERROR: Tracks must be provided as an array.';
  end if;

  if jsonb_array_length(p_tracks) < 1
     or jsonb_array_length(p_tracks) > 20 then
    raise exception 'VALIDATION_ERROR: An event must have between 1 and 20 tracks.';
  end if;

  perform 1 from public.events where id = p_event_id for update;
  if not found then
    raise exception 'NOT_FOUND';
  end if;

  if exists (
    select 1
    from jsonb_array_elements(p_tracks) as item
    group by lower(btrim(item->>'name'))
    having count(*) > 1
  ) then
    raise exception 'DUPLICATE_TRACK_NAME: Track names must be unique within an event.';
  end if;

  if exists (
    select 1
    from jsonb_array_elements(p_tracks) as item
    group by (item->>'id')::uuid
    having count(*) > 1
  ) then
    raise exception 'DUPLICATE_TRACK_ID: A track identifier is repeated in the request.';
  end if;

  if exists (
    select 1
    from jsonb_array_elements(p_tracks) as item
    where coalesce(length(btrim(item->>'name')), 0) < 2
       or length(btrim(item->>'name')) > 100
       or length(coalesce(item->>'description', '')) > 1000
       or length(coalesce(item->>'instructions', '')) > 2000
  ) then
    raise exception 'INVALID_TRACKS: Provide between one and twenty valid event tracks.';
  end if;

  if exists (
    select 1
    from jsonb_array_elements(p_tracks) as item
    join public.event_tracks existing on existing.id = (item->>'id')::uuid
    where existing.event_id <> p_event_id
  ) then
    raise exception 'TRACK_ID_CONFLICT: A track identifier already belongs to another event.';
  end if;

  if exists (
    select 1
    from public.event_tracks old_track
    where old_track.event_id = p_event_id
      and not exists (
        select 1
        from jsonb_array_elements(p_tracks) as item
        where (item->>'id')::uuid = old_track.id
      )
      and (
        exists (
          select 1 from public.teams team
          where team.event_id = p_event_id
            and team.track_id = old_track.id
        )
        or exists (
          select 1 from public.submissions submission
          where submission.event_id = p_event_id
            and submission.track_id = old_track.id
        )
      )
  ) then
    raise exception 'CONFLICT: A track cannot be removed while an existing team or submission still uses it.';
  end if;

  delete from public.event_tracks old_track
  where old_track.event_id = p_event_id
    and not exists (
      select 1
      from jsonb_array_elements(p_tracks) as item
      where (item->>'id')::uuid = old_track.id
    );

  for v_item in
    select value
    from jsonb_array_elements(p_tracks)
  loop
    v_track_id := (v_item->>'id')::uuid;

    insert into public.event_tracks (
      id,
      event_id,
      name,
      description,
      instructions,
      position
    )
    values (
      v_track_id,
      p_event_id,
      btrim(v_item->>'name'),
      coalesce(v_item->>'description', ''),
      nullif(btrim(coalesce(v_item->>'instructions', '')), ''),
      greatest(1, coalesce((v_item->>'position')::integer, 1))
    )
    on conflict (id) do update
      set name = excluded.name,
          description = excluded.description,
          instructions = excluded.instructions,
          position = excluded.position
      where public.event_tracks.event_id = p_event_id;
  end loop;

  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'id', track.id,
        'name', track.name,
        'description', track.description,
        'instructions', track.instructions,
        'position', track.position
      )
      order by track.position, track.name
    ),
    '[]'::jsonb
  )
  into v_result
  from public.event_tracks track
  where track.event_id = p_event_id;

  return v_result;
end;
$$;

revoke all on function public.sync_event_tracks_atomic(uuid, jsonb) from public;
grant execute on function public.sync_event_tracks_atomic(uuid, jsonb) to authenticated;
