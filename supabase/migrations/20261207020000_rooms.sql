-- ==========================================================
-- Study rooms. The creator picks how the clock is controlled:
--   apart   everyone runs their own timer; only statuses are shared
--   host    one shared timer, only the host controls it
--   anyone  one shared timer, any member controls it
--   vote    one shared timer; a change needs a majority within 15 s
-- Live statuses travel by Realtime presence (nothing stored). The shared
-- timer is a JSON snapshot on the room row, written through
-- set_room_timer(), which checks who may change it.
-- ==========================================================

create table public.rooms (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(trim(name)) between 1 and 40),
  mode text not null check (mode in ('apart', 'host', 'anyone', 'vote')),
  host uuid not null default auth.uid() references auth.users on delete cascade,
  code text not null unique default upper(substr(md5(gen_random_uuid()::text), 1, 6)),
  plan jsonb not null, -- focus, shortBreak, longBreak, longEvery: one budget for all
  timer jsonb, -- the shared timer (null in "apart" rooms)
  created_at timestamptz not null default now()
);

create table public.room_members (
  room_id uuid not null references public.rooms on delete cascade,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (room_id, user_id)
);

-- Vote rooms: someone proposes a change, the others agree (or not)
create table public.room_proposals (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms on delete cascade,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  action text not null check (char_length(action) between 1 and 40),
  expires_at timestamptz not null default now() + interval '15 seconds',
  passed boolean not null default false,
  used boolean not null default false
);

create table public.room_votes (
  proposal_id uuid not null references public.room_proposals on delete cascade,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  yes boolean not null,
  primary key (proposal_id, user_id)
);

alter table public.rooms enable row level security;
alter table public.room_members enable row level security;
alter table public.room_proposals enable row level security;
alter table public.room_votes enable row level security;

create function public.in_room(rid uuid)
returns boolean
language sql
stable
security definer set search_path = ''
as $$
  select exists (
    select 1 from public.room_members
    where room_id = rid and user_id = (select auth.uid())
  );
$$;

create policy "Members see their rooms" on public.rooms
  for select to authenticated using (public.in_room(id));
create policy "Members see each other" on public.room_members
  for select to authenticated using (public.in_room(room_id));
create policy "You can leave a room" on public.room_members
  for delete to authenticated using (user_id = (select auth.uid()));
create policy "Members see proposals" on public.room_proposals
  for select to authenticated using (public.in_room(room_id));
create policy "Members see votes" on public.room_votes
  for select to authenticated
  using (exists (
    select 1 from public.room_proposals p
    where p.id = proposal_id and public.in_room(p.room_id)
  ));

-- Live updates for the shared timer and the votes
alter publication supabase_realtime add table public.rooms, public.room_proposals, public.room_votes;

-- ---------- Functions ----------
create function public.create_room(name text, mode text, plan jsonb)
returns public.rooms
language plpgsql
security definer set search_path = ''
as $$
declare
  r public.rooms;
begin
  insert into public.rooms (name, mode, host, plan)
  values (trim(name), mode, auth.uid(), plan)
  returning * into r;
  insert into public.room_members (room_id, user_id) values (r.id, auth.uid());
  return r;
end;
$$;

create function public.join_room(code text)
returns public.rooms
language plpgsql
security definer set search_path = ''
as $$
declare
  r public.rooms;
begin
  select * into r from public.rooms where rooms.code = upper(trim(join_room.code));
  if r.id is null then
    raise exception 'No room with that code';
  end if;
  insert into public.room_members (room_id, user_id)
  values (r.id, auth.uid())
  on conflict do nothing;
  return r;
end;
$$;

-- Changes the shared timer, if the room's mode lets the caller do it
create function public.set_room_timer(rid uuid, timer jsonb, proposal uuid default null)
returns void
language plpgsql
security definer set search_path = ''
as $$
declare
  r public.rooms;
  p public.room_proposals;
begin
  select * into r from public.rooms where id = rid;
  if r.id is null or not public.in_room(rid) then
    raise exception 'You''re not in this room';
  end if;
  if r.mode = 'apart' then
    raise exception 'In this room, everyone runs their own timer';
  elsif r.mode = 'host' and r.host <> auth.uid() then
    raise exception 'Only the host controls this room''s timer';
  elsif r.mode = 'vote' then
    select * into p from public.room_proposals
    where id = proposal and room_id = rid and user_id = auth.uid()
      and passed and not used;
    if p.id is null then
      raise exception 'This change needs the room''s vote first';
    end if;
    update public.room_proposals set used = true where id = p.id;
  end if;
  update public.rooms set timer = set_room_timer.timer where id = rid;
end;
$$;

-- Vote rooms: propose a change (the proposer agrees, of course)
create function public.propose(rid uuid, action text)
returns public.room_proposals
language plpgsql
security definer set search_path = ''
as $$
declare
  p public.room_proposals;
begin
  if not public.in_room(rid) then
    raise exception 'You''re not in this room';
  end if;
  insert into public.room_proposals (room_id, user_id, action)
  values (rid, auth.uid(), action)
  returning * into p;
  perform public.vote(p.id, true);
  select * into p from public.room_proposals where id = p.id;
  return p;
end;
$$;

-- A vote; a majority of the room's members (more than half) passes it
create function public.vote(proposal uuid, yes boolean)
returns boolean
language plpgsql
security definer set search_path = ''
as $$
declare
  p public.room_proposals;
  members int;
  ayes int;
begin
  select * into p from public.room_proposals where id = proposal;
  if p.id is null or not public.in_room(p.room_id) then
    raise exception 'No such proposal';
  end if;
  if p.expires_at < now() then
    raise exception 'Too late: the vote is over';
  end if;
  insert into public.room_votes (proposal_id, user_id, yes)
  values (proposal, auth.uid(), vote.yes)
  on conflict (proposal_id, user_id) do update set yes = excluded.yes;
  select count(*) into members from public.room_members where room_id = p.room_id;
  select count(*) into ayes from public.room_votes where proposal_id = proposal and room_votes.yes;
  if ayes * 2 > members then
    update public.room_proposals set passed = true where id = proposal;
    return true;
  end if;
  return false;
end;
$$;

revoke execute on function public.create_room, public.join_room, public.set_room_timer, public.propose, public.vote from public, anon;
grant execute on function public.create_room, public.join_room, public.set_room_timer, public.propose, public.vote to authenticated;
