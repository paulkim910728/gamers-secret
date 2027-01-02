-- Gamer's secret Phase 3: 앱 전체 이달의 게임 순위 RPC + 공유 기록 이의 제기(점수 수정 요청)
-- Daily flow 프로젝트에 gs_ 접두어만 추가 (MeGo 테이블·함수 미변경).

-- 1) 월별 집계 성능용 인덱스 --------------------------------------------
create index if not exists gs_sessions_played_on on public.gs_sessions (played_on);

-- 2) 앱 전체 사용자 이달의 게임 순위 (익명 집계, 개인 정보 미노출) -------
create or replace function public.gs_monthly_game_ranking(
  p_month text default null,
  p_limit int default 20
)
returns table (
  game_id text,
  game_name text,
  plays int,
  players int,
  prev_rank int
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  m text;
  cur_start date;
  cur_end date;
  prev_start date;
  lim int := greatest(1, least(coalesce(p_limit, 20), 50));
begin
  if (select auth.uid()) is null then
    raise exception 'not signed in';
  end if;

  if p_month is not null and p_month ~ '^\d{4}-(0[1-9]|1[0-2])$' then
    m := p_month;
  else
    m := to_char((now() at time zone 'Asia/Seoul')::date, 'YYYY-MM');
  end if;

  cur_start := to_date(m || '-01', 'YYYY-MM-DD');
  cur_end := (cur_start + interval '1 month')::date;
  prev_start := (cur_start - interval '1 month')::date;

  return query
  with cur as (
    select
      s.game_id,
      (array_agg(s.game_name order by s.created_at desc))[1] as game_name,
      count(*)::int as plays,
      count(distinct s.created_by)::int as players
    from public.gs_sessions s
    where s.played_on >= cur_start and s.played_on < cur_end
    group by s.game_id
  ),
  prev as (
    select
      s.game_id,
      row_number() over (order by count(*) desc, count(distinct s.created_by) desc, s.game_id asc)::int as rk
    from public.gs_sessions s
    where s.played_on >= prev_start and s.played_on < cur_start
    group by s.game_id
  )
  select
    c.game_id,
    c.game_name,
    c.plays,
    c.players,
    p.rk as prev_rank
  from cur c
  left join prev p on p.game_id = c.game_id
  order by c.plays desc, c.players desc, c.game_name asc
  limit lim;
end $$;

revoke all on function public.gs_monthly_game_ranking(text, int) from public, anon;
grant execute on function public.gs_monthly_game_ranking(text, int) to authenticated;

-- 3) 공유 기록 이의 제기 (점수 수정 요청) -------------------------------
create table if not exists public.gs_session_disputes (
  id bigint generated always as identity primary key,
  session_id uuid not null references public.gs_sessions(id) on delete cascade,
  requester_id uuid not null default auth.uid() references public.gs_profiles(id) on delete cascade,
  message text not null check (char_length(trim(message)) between 1 and 300),
  status text not null default 'open' check (status in ('open', 'resolved', 'dismissed')),
  resolution text check (resolution is null or char_length(resolution) <= 200),
  created_at timestamptz not null default now(),
  resolved_at timestamptz
);

create index if not exists gs_disputes_session on public.gs_session_disputes (session_id);
create index if not exists gs_disputes_requester on public.gs_session_disputes (requester_id);
create index if not exists gs_disputes_open on public.gs_session_disputes (session_id) where status = 'open';

alter table public.gs_session_disputes enable row level security;

-- 읽기: 기록 만든 사람 또는 요청을 보낸 본인만
create policy gs_disputes_select on public.gs_session_disputes
  for select to authenticated
  using (
    requester_id = (select auth.uid())
    or gs_private.owns_session(session_id)
  );

-- 작성: 공유 기록에 연결된 참가자(기록 작성자 제외)만 open 상태로 생성
create policy gs_disputes_insert on public.gs_session_disputes
  for insert to authenticated
  with check (
    requester_id = (select auth.uid())
    and status = 'open'
    and gs_private.can_see_session(session_id)
    and not gs_private.owns_session(session_id)
  );

-- 처리: 기록을 만든 사람만 resolved / dismissed로 변경
create policy gs_disputes_update on public.gs_session_disputes
  for update to authenticated
  using (gs_private.owns_session(session_id))
  with check (
    gs_private.owns_session(session_id)
    and status in ('resolved', 'dismissed')
  );

-- 취소: 요청한 본인이 아직 open인 요청만 삭제 가능
create policy gs_disputes_delete on public.gs_session_disputes
  for delete to authenticated
  using (
    requester_id = (select auth.uid())
    and status = 'open'
  );

-- Daily flow 프로젝트는 새 테이블 기본 권한이 없으므로 명시 부여
grant select, insert, update, delete on public.gs_session_disputes to authenticated;
grant select, insert, update, delete on public.gs_session_disputes to service_role;
