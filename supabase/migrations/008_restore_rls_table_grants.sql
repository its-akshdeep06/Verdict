-- Restore PostgREST role grants for VERDICT tables.
-- Row-level security remains enabled on every application table; policies remain the authorization boundary.
grant usage on schema public to anon, authenticated;
grant select on all tables in schema public to anon;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant usage, select on all sequences in schema public to anon, authenticated;
