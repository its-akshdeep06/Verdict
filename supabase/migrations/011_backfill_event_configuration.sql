-- Backfill configuration rows for events created before atomic setup was introduced.
insert into public.event_rules (event_id)
select e.id
from public.events e
where not exists (
  select 1 from public.event_rules r where r.event_id = e.id
);

insert into public.event_tracks (event_id, name, description, position)
select e.id, 'Open Innovation', 'Build a solution to a problem that matters.', 1
from public.events e
where not exists (
  select 1 from public.event_tracks t where t.event_id = e.id
);
