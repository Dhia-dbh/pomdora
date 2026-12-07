-- ==========================================================
-- Leaderboards: everyone's focus minutes for the day (UTC), and groups.
-- Sessions stay private: these functions only ever expose a nickname
-- and a total, never the sessions themselves.
-- ==========================================================

-- ---------- The global board ----------
-- The top 50 for a UTC day, plus the caller (wherever they are)
create function public.daily_leaderboard(day date default (now() at time zone 'utc')::date)
returns table (rank bigint, user_id uuid, nickname text, minutes bigint, is_me boolean)
language sql
stable
security definer set search_path = ''
as $$
  with totals as (
    select s.user_id, sum(s.worked_min)::bigint as minutes
    from public.sessions s
    where s.started_at >= day::timestamp at time zone 'utc'
      and s.started_at < (day + 1)::timestamp at time zone 'utc'
    group by s.user_id
  ),
  ranked as (
    select rank() over (order by t.minutes desc) as rank, t.user_id, p.nickname, t.minutes
    from totals t
    join public.profiles p on p.id = t.user_id
  )
  select r.rank, r.user_id, r.nickname, r.minutes, r.user_id = (select auth.uid())
  from ranked r
  where r.rank <= 50 or r.user_id = (select auth.uid())
  order by r.rank, r.nickname;
$$;

revoke execute on function public.daily_leaderboard from public, anon;
grant execute on function public.daily_leaderboard to authenticated;

-- ---------- Groups ----------
create table public.groups (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(trim(name)) between 1 and 40),
  is_public boolean not null default false, -- listed for anyone to join
  invite_code text not null unique default upper(substr(md5(gen_random_uuid()::text), 1, 8)),
  owner uuid not null default auth.uid() references auth.users on delete cascade,
  created_at timestamptz not null default now()
);

create table public.group_members (
  group_id uuid not null references public.groups on delete cascade,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (group_id, user_id)
);

create index group_members_by_user on public.group_members (user_id);

alter table public.groups enable row level security;
alter table public.group_members enable row level security;

-- Is the caller in this group? (A function, so the policies below don't
-- have to read group_members through its own policy.)
create function public.is_member(gid uuid)
returns boolean
language sql
stable
security definer set search_path = ''
as $$
  select exists (
    select 1 from public.group_members
    where group_id = gid and user_id = (select auth.uid())
  );
$$;

create policy "Public groups, and your own, are visible"
  on public.groups for select to authenticated
  using (is_public or public.is_member(id));

create policy "The owner can rename their group"
  on public.groups for update to authenticated
  using (owner = (select auth.uid()));

create policy "The owner can delete their group"
  on public.groups for delete to authenticated
  using (owner = (select auth.uid()));

create policy "Members see who else is in their groups"
  on public.group_members for select to authenticated
  using (public.is_member(group_id));

create policy "You can leave a group"
  on public.group_members for delete to authenticated
  using (user_id = (select auth.uid()));

-- Creating and joining go through functions, so codes stay the only way in

create function public.create_group(name text, is_public boolean default false)
returns public.groups
language plpgsql
security definer set search_path = ''
as $$
declare
  g public.groups;
begin
  insert into public.groups (name, is_public, owner)
  values (trim(name), is_public, auth.uid())
  returning * into g;
  insert into public.group_members (group_id, user_id) values (g.id, auth.uid());
  return g;
end;
$$;

-- Join with an invite code (any group), or by id (public groups only)
create function public.join_group(code text default null, gid uuid default null)
returns public.groups
language plpgsql
security definer set search_path = ''
as $$
declare
  g public.groups;
begin
  select * into g from public.groups
  where (code is not null and invite_code = upper(trim(code)))
     or (gid is not null and id = gid and is_public);
  if g.id is null then
    raise exception 'No group with that code';
  end if;
  insert into public.group_members (group_id, user_id)
  values (g.id, auth.uid())
  on conflict do nothing;
  return g;
end;
$$;

-- A group's board for a UTC day: every member, even with 0 minutes
create function public.group_leaderboard(gid uuid, day date default (now() at time zone 'utc')::date)
returns table (rank bigint, user_id uuid, nickname text, minutes bigint, is_me boolean)
language sql
stable
security definer set search_path = ''
as $$
  with totals as (
    select m.user_id, coalesce(sum(s.worked_min), 0)::bigint as minutes
    from public.group_members m
    left join public.sessions s
      on s.user_id = m.user_id
     and s.started_at >= day::timestamp at time zone 'utc'
     and s.started_at < (day + 1)::timestamp at time zone 'utc'
    where m.group_id = gid and public.is_member(gid)
    group by m.user_id
  )
  select rank() over (order by t.minutes desc), t.user_id, p.nickname, t.minutes,
         t.user_id = (select auth.uid())
  from totals t
  join public.profiles p on p.id = t.user_id
  order by 1, p.nickname;
$$;

-- Public groups to discover, with how many people are in them
create function public.public_groups()
returns table (id uuid, name text, members bigint)
language sql
stable
security definer set search_path = ''
as $$
  select g.id, g.name, count(m.user_id)
  from public.groups g
  left join public.group_members m on m.group_id = g.id
  where g.is_public
  group by g.id
  order by count(m.user_id) desc, g.created_at desc
  limit 50;
$$;

revoke execute on function public.create_group, public.join_group, public.group_leaderboard, public.public_groups from public, anon;
grant execute on function public.create_group, public.join_group, public.group_leaderboard, public.public_groups to authenticated;
