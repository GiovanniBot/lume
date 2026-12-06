-- Live arrival: the web app subscribes to Supabase Realtime (postgres_changes, INSERT on questions and
-- exercises, filtered by user_id) so Hoje can announce what the learner's agent just sent. Realtime only
-- delivers a row to a subscriber whose RLS lets them select it, so each learner only hears about their own.
-- Idempotent: running it again (or on a project where the tables are already published) changes nothing.

do $$
declare
  published text;
begin
  -- Supabase always has this publication; it is created here only where it is missing (a bare Postgres).
  if not exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    create publication supabase_realtime;
  end if;

  foreach published in array array['questions', 'exercises'] loop
    if not exists (
      select 1
      from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = published
    ) then
      execute format('alter publication supabase_realtime add table public.%I', published);
    end if;
  end loop;
end
$$;
