-- ==========================================================
-- Pauses have no limit any more: a session can be paused as often and
-- for as long as needed, and extra time is gone (extra_min stays 0).
-- The old checks capped pauses at 3 and a session's span at 3 hours.
-- ==========================================================
do $$
declare
  c record;
begin
  for c in
    select conname
    from pg_constraint
    where conrelid = 'public.sessions'::regclass
      and contype = 'c'
      and (
        pg_get_constraintdef(oid) like '%pauses%'
        or pg_get_constraintdef(oid) like '%03:00:00%'
      )
  loop
    execute format('alter table public.sessions drop constraint %I', c.conname);
  end loop;
end $$;

alter table public.sessions
  add constraint sessions_pauses_check check (pauses >= 0),
  -- A long pause can stretch a session, but not past a day
  add constraint sessions_span_check check (ended_at <= started_at + interval '1 day');
