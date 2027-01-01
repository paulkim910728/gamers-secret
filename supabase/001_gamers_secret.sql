-- Gamer's secret: 계정·친구·클랜·공유 기록 (Daily flow 프로젝트에 적용, 2027-01-01, 마이그레이션 gamers_secret_init)
-- 기존 프로젝트에 함께 넣는 것을 전제로 모든 이름 앞에 gs_ 를 붙임.
-- 로그인(auth.users)은 같은 프로젝트의 다른 앱과 공유됨. 앱 안 프로필은 처음 열 때 직접 만듦.

create schema if not exists gs_private;

-- 1) 프로필 ------------------------------------------------------------
create table public.gs_profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  nickname text not null check (char_length(nickname) between 1 and 30),
  friend_code text not null unique default ('GS-' || upper(substr(md5(gen_random_uuid()::text), 1, 6))),
  avatar_color text,
  created_at timestamptz not null default now()
);

-- 2) 친구 ---------------------------------------------------------------
create table public.gs_friendships (
  id bigint generated always as identity primary key,
  requester uuid not null references public.gs_profiles(id) on delete cascade,
  addressee uuid not null references public.gs_profiles(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending','accepted')),
  created_at timestamptz not null default now(),
  check (requester <> addressee)
);
create unique index gs_friendships_pair on public.gs_friendships (least(requester, addressee), greatest(requester, addressee));
create index gs_friendships_addressee on public.gs_friendships (addressee);

-- 3) 게임 정보 ----------------------------------------------------------
-- 내 라이브러리(내가 고친 점수 항목·코칭 포함)
create table public.gs_user_games (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  game_id text not null check (char_length(game_id) <= 40),
  data jsonb not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, game_id)
);
-- AI가 정리한 게임 정보 캐시(모두 읽기, 쓰기는 서버 함수만)
create table public.gs_game_catalog (
  id text primary key check (char_length(id) <= 40),
  data jsonb not null,
  updated_at timestamptz not null default now()
);

-- 4) 기록 ---------------------------------------------------------------
create table public.gs_sessions (
  id uuid primary key default gen_random_uuid(),
  game_id text not null,
  game_name text not null,
  played_on date not null default current_date,
  minutes int check (minutes >= 0),
  created_by uuid not null default auth.uid() references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index gs_sessions_created_by on public.gs_sessions (created_by);

create table public.gs_session_players (
  id bigint generated always as identity primary key,
  session_id uuid not null references public.gs_sessions(id) on delete cascade,
  name text not null check (char_length(name) <= 30),
  score numeric,
  winner boolean not null default false,
  turn_order int check (turn_order between 1 and 20),
  user_id uuid references public.gs_profiles(id) on delete set null  -- 친구 계정과 연결되면 그 친구 기록에도 보임
);
create index gs_session_players_session on public.gs_session_players (session_id);
create index gs_session_players_user on public.gs_session_players (user_id);

-- 복기 메모는 사람마다 따로, 본인만
create table public.gs_session_notes (
  session_id uuid not null references public.gs_sessions(id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  tags text[] not null default '{}',
  breakdown jsonb,
  turning text, good text, bad text, next text,
  rating int check (rating between 0 and 5),
  updated_at timestamptz not null default now(),
  primary key (session_id, user_id)
);

-- 5) 클랜 ---------------------------------------------------------------
create table public.gs_clans (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 30),
  motto text check (char_length(motto) <= 60),
  color text,
  owner uuid not null default auth.uid() references public.gs_profiles(id) on delete cascade,
  created_at timestamptz not null default now()
);
create table public.gs_clan_members (
  clan_id uuid not null references public.gs_clans(id) on delete cascade,
  user_id uuid not null references public.gs_profiles(id) on delete cascade,
  role text not null default 'member' check (role in ('owner','admin','member')),
  joined_at timestamptz not null default now(),
  primary key (clan_id, user_id)
);
create index gs_clan_members_user on public.gs_clan_members (user_id);
create table public.gs_clan_invites (
  code text primary key default upper(substr(md5(gen_random_uuid()::text), 1, 8)),
  clan_id uuid not null references public.gs_clans(id) on delete cascade,
  created_by uuid not null default auth.uid() references public.gs_profiles(id) on delete cascade,
  expires_at timestamptz not null default now() + interval '7 days'
);

-- 6) 권한 확인 함수 (API에 드러나지 않는 스키마) -------------------------
create or replace function gs_private.is_friend(a uuid, b uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.gs_friendships f
    where f.status = 'accepted' and ((f.requester = a and f.addressee = b) or (f.requester = b and f.addressee = a)));
$$;
create or replace function gs_private.can_see_session(sid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.gs_sessions s where s.id = sid and s.created_by = (select auth.uid()))
      or exists (select 1 from public.gs_session_players p where p.session_id = sid and p.user_id = (select auth.uid()));
$$;
create or replace function gs_private.owns_session(sid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.gs_sessions s where s.id = sid and s.created_by = (select auth.uid()));
$$;
create or replace function gs_private.clan_role(cid uuid) returns text
language sql stable security definer set search_path = '' as $$
  select m.role from public.gs_clan_members m where m.clan_id = cid and m.user_id = (select auth.uid());
$$;
create or replace function gs_private.shares_clan(other uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.gs_clan_members a join public.gs_clan_members b on a.clan_id = b.clan_id
    where a.user_id = (select auth.uid()) and b.user_id = other);
$$;
grant usage on schema gs_private to authenticated;
revoke all on all functions in schema gs_private from public, anon;
grant execute on all functions in schema gs_private to authenticated;

-- 7) 보안 규칙(RLS) -----------------------------------------------------
alter table public.gs_profiles enable row level security;
alter table public.gs_friendships enable row level security;
alter table public.gs_user_games enable row level security;
alter table public.gs_game_catalog enable row level security;
alter table public.gs_sessions enable row level security;
alter table public.gs_session_players enable row level security;
alter table public.gs_session_notes enable row level security;
alter table public.gs_clans enable row level security;
alter table public.gs_clan_members enable row level security;
alter table public.gs_clan_invites enable row level security;

-- 프로필: 나, 친구(요청 중 포함), 같은 클랜만 보임. 친구 코드 찾기는 아래 함수로.
create policy gs_profiles_select on public.gs_profiles for select to authenticated using (
  id = (select auth.uid())
  or exists (select 1 from public.gs_friendships f where (f.requester = (select auth.uid()) and f.addressee = gs_profiles.id) or (f.addressee = (select auth.uid()) and f.requester = gs_profiles.id))
  or gs_private.shares_clan(id));
create policy gs_profiles_insert on public.gs_profiles for insert to authenticated with check (id = (select auth.uid()));
create policy gs_profiles_update on public.gs_profiles for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- 친구: 나와 관련된 것만. 요청은 내가, 수락은 받은 사람이.
create policy gs_friend_select on public.gs_friendships for select to authenticated using ((select auth.uid()) in (requester, addressee));
create policy gs_friend_insert on public.gs_friendships for insert to authenticated with check (requester = (select auth.uid()) and status = 'pending');
create policy gs_friend_accept on public.gs_friendships for update to authenticated using (addressee = (select auth.uid())) with check (addressee = (select auth.uid()) and status = 'accepted');
create policy gs_friend_delete on public.gs_friendships for delete to authenticated using ((select auth.uid()) in (requester, addressee));

-- 내 라이브러리: 본인만
create policy gs_user_games_all on public.gs_user_games for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
-- 게임 정보 캐시: 로그인한 사람 읽기만
create policy gs_catalog_select on public.gs_game_catalog for select to authenticated using (true);

-- 기록: 만든 사람 + 참가자로 연결된 사람이 읽기, 고치기·지우기는 만든 사람만
create policy gs_sessions_select on public.gs_sessions for select to authenticated using (created_by = (select auth.uid()) or gs_private.can_see_session(id));
create policy gs_sessions_insert on public.gs_sessions for insert to authenticated with check (created_by = (select auth.uid()));
create policy gs_sessions_update on public.gs_sessions for update to authenticated using (created_by = (select auth.uid())) with check (created_by = (select auth.uid()));
create policy gs_sessions_delete on public.gs_sessions for delete to authenticated using (created_by = (select auth.uid()));

-- 참가자: 기록을 볼 수 있으면 읽기. 쓰기는 기록 만든 사람만, 계정 연결은 나 또는 수락된 친구만.
create policy gs_players_select on public.gs_session_players for select to authenticated using (gs_private.can_see_session(session_id));
create policy gs_players_insert on public.gs_session_players for insert to authenticated with check (
  gs_private.owns_session(session_id) and (user_id is null or user_id = (select auth.uid()) or gs_private.is_friend((select auth.uid()), user_id)));
create policy gs_players_update on public.gs_session_players for update to authenticated using (gs_private.owns_session(session_id)) with check (
  gs_private.owns_session(session_id) and (user_id is null or user_id = (select auth.uid()) or gs_private.is_friend((select auth.uid()), user_id)));
create policy gs_players_delete on public.gs_session_players for delete to authenticated using (gs_private.owns_session(session_id));

-- 복기 메모: 본인 것만, 볼 수 있는 기록에만
create policy gs_notes_all on public.gs_session_notes for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()) and gs_private.can_see_session(session_id));

-- 클랜: 멤버만 보기, 만들기는 누구나(만든 사람이 주인), 고치기·해체는 주인
create policy gs_clans_select on public.gs_clans for select to authenticated using (owner = (select auth.uid()) or gs_private.clan_role(id) is not null);
create policy gs_clans_insert on public.gs_clans for insert to authenticated with check (owner = (select auth.uid()));
create policy gs_clans_update on public.gs_clans for update to authenticated using (owner = (select auth.uid())) with check (owner = (select auth.uid()));
create policy gs_clans_delete on public.gs_clans for delete to authenticated using (owner = (select auth.uid()));

-- 멤버: 같은 클랜 멤버끼리 보기. 주인·관리자는 친구를 넣을 수 있고, 본인은 나갈 수 있음. 초대 코드 가입은 함수로.
create policy gs_members_select on public.gs_clan_members for select to authenticated using (gs_private.clan_role(clan_id) is not null);
create policy gs_members_insert on public.gs_clan_members for insert to authenticated with check (
  gs_private.clan_role(clan_id) in ('owner','admin') and role = 'member' and gs_private.is_friend((select auth.uid()), user_id));
create policy gs_members_delete on public.gs_clan_members for delete to authenticated using (
  (user_id = (select auth.uid()) and role <> 'owner') or (gs_private.clan_role(clan_id) = 'owner' and user_id <> (select auth.uid())));

-- 초대 코드: 멤버가 만들고 볼 수 있음
create policy gs_invites_select on public.gs_clan_invites for select to authenticated using (gs_private.clan_role(clan_id) is not null);
create policy gs_invites_insert on public.gs_clan_invites for insert to authenticated with check (created_by = (select auth.uid()) and gs_private.clan_role(clan_id) is not null);
create policy gs_invites_delete on public.gs_clan_invites for delete to authenticated using (gs_private.clan_role(clan_id) in ('owner','admin'));

-- 8) 트리거·함수 --------------------------------------------------------
-- 클랜을 만들면 만든 사람이 주인으로 들어감
create or replace function gs_private.add_clan_owner() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.gs_clan_members (clan_id, user_id, role) values (new.id, new.owner, 'owner');
  return new;
end $$;
create trigger gs_clans_owner after insert on public.gs_clans for each row execute function gs_private.add_clan_owner();

-- 친구 코드로 사람 찾기(닉네임만 돌려줌)
create or replace function public.gs_find_by_code(code text) returns table (id uuid, nickname text)
language sql stable security definer set search_path = '' as $$
  select p.id, p.nickname from public.gs_profiles p where p.friend_code = upper(trim(code)) and p.id <> (select auth.uid());
$$;
-- 초대 코드로 클랜 가입
create or replace function public.gs_join_clan(code text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare cid uuid;
begin
  if (select auth.uid()) is null then raise exception 'not signed in'; end if;
  if not exists (select 1 from public.gs_profiles where id = (select auth.uid())) then raise exception 'no profile'; end if;
  select i.clan_id into cid from public.gs_clan_invites i where i.code = upper(trim(gs_join_clan.code)) and i.expires_at > now();
  if cid is null then raise exception 'invalid or expired code'; end if;
  insert into public.gs_clan_members (clan_id, user_id) values (cid, (select auth.uid())) on conflict do nothing;
  return cid;
end $$;
revoke all on function public.gs_find_by_code(text) from public, anon;
revoke all on function public.gs_join_clan(text) from public, anon;
grant execute on function public.gs_find_by_code(text) to authenticated;
grant execute on function public.gs_join_clan(text) to authenticated;
