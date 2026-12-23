-- Ensure team formation happens after registration opens and no later than event start.
alter table public.event_schedules
  add constraint chk_team_formation_window
  check (team_formation_closes_at >= registration_opens_at and team_formation_closes_at <= event_starts_at);
