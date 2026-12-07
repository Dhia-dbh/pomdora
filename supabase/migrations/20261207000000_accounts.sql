-- ==========================================================
-- Accounts: a profile per user, and their focus sessions.
-- Everything is private by default (row-level security); only nicknames
-- are visible to other signed-in users, for leaderboards and rooms.
-- ==========================================================

-- ---------- Profiles ----------
create table public.profiles (
  id uuid primary key references auth.users on delete cascade,
  nickname text not null default 'Focus friend'
    check (char_length(nickname) between 1 and 24),
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

create policy "Signed-in users can see nicknames"
  on public.profiles for select to authenticated
  using (true);

create policy "You can rename yourself"
  on public.profiles for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

-- Every new user gets a profile, named from what they typed at sign-up
-- (or their Google name)
create function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
begin
  insert into public.profiles (id, nickname)
  values (
    new.id,
    coalesce(
      nullif(left(trim(new.raw_user_meta_data ->> 'nickname'), 24), ''),
      nullif(left(trim(new.raw_user_meta_data ->> 'full_name'), 24), ''),
      'Focus friend'
    )
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------- Sessions ----------
-- The id is made on the device, so uploading twice changes nothing
create table public.sessions (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  started_at timestamptz not null,
  ended_at timestamptz not null,
  planned_min smallint not null check (planned_min between 5 and 90),
  worked_min smallint not null check (worked_min between 1 and 90),
  extra_min smallint not null default 0 check (extra_min between 0 and 45),
  pauses smallint not null default 0 check (pauses between 0 and 3),
  outcome text not null check (outcome in ('full', 'early', 'abandoned')),
  created_at timestamptz not null default now(),
  -- The time worked fits between start and end (pauses only add to the span)
  check (ended_at >= started_at + make_interval(mins => worked_min) - interval '1 minute'),
  check (ended_at <= started_at + interval '3 hours')
);

create index sessions_by_user on public.sessions (user_id, started_at desc);
create index sessions_by_start on public.sessions (started_at);

alter table public.sessions enable row level security;

create policy "You see your own sessions"
  on public.sessions for select to authenticated
  using (user_id = (select auth.uid()));

create policy "You add your own sessions"
  on public.sessions for insert to authenticated
  with check (user_id = (select auth.uid()));

create policy "You can delete your own sessions"
  on public.sessions for delete to authenticated
  using (user_id = (select auth.uid()));

-- A timer in the browser can't be made cheat-proof, but the numbers can
-- at least be plausible: nothing from the future, and at most 16 hours of
-- focus in one (UTC) day
create function public.check_session()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
declare
  day_start timestamptz := date_trunc('day', new.started_at at time zone 'utc') at time zone 'utc';
  day_total int;
begin
  if new.ended_at > now() + interval '5 minutes' then
    raise exception 'A session can''t end in the future';
  end if;
  select coalesce(sum(worked_min), 0) into day_total
    from public.sessions
    where user_id = new.user_id
      and started_at >= day_start
      and started_at < day_start + interval '1 day';
  if day_total + new.worked_min > 16 * 60 then
    raise exception 'More than 16 hours of focus in one day';
  end if;
  return new;
end;
$$;

create trigger sessions_are_plausible
  before insert on public.sessions
  for each row execute function public.check_session();
