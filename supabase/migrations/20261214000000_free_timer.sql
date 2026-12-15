-- ==========================================================
-- The free timer: focus counts up with no planned length. Its sessions
-- are saved with planned_min = 0, and can run past 90 minutes (up to
-- 16 hours, the most allowed in a day anyway).
-- ==========================================================
alter table public.sessions
  drop constraint if exists sessions_planned_min_check,
  drop constraint if exists sessions_worked_min_check;

alter table public.sessions
  -- 0 = the free timer; otherwise the plan's length
  add constraint sessions_planned_min_check
    check (planned_min = 0 or planned_min between 5 and 90),
  add constraint sessions_worked_min_check
    check (worked_min between 1 and 16 * 60);
