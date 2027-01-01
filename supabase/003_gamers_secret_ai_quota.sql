-- Applied to Supabase project "Daily flow" on 2027-01-01 as migration gamers_secret_ai_quota.
-- Per-user daily AI count (Seoul day) for the gs-ai Edge Function. Only the server (service_role) can count.
create table public.gs_ai_usage (
  user_id uuid not null references auth.users(id) on delete cascade,
  day date not null,
  count int not null default 0 check (count >= 0),
  primary key (user_id, day)
);
alter table public.gs_ai_usage enable row level security;
create policy gs_ai_usage_select on public.gs_ai_usage for select to authenticated using (user_id = (select auth.uid()));
grant select on public.gs_ai_usage to authenticated;
grant select, insert, update, delete on public.gs_ai_usage to service_role;

create or replace function public.gs_consume_ai(p_user uuid, p_limit int, p_global int)
returns table(allowed boolean, used int, remaining int, reason text)
language plpgsql security definer set search_path = ''
as $$
declare d date := (now() at time zone 'Asia/Seoul')::date; c int; total int;
begin
  insert into public.gs_ai_usage(user_id, day, count) values (p_user, d, 0) on conflict (user_id, day) do nothing;
  select u.count into c from public.gs_ai_usage u where u.user_id = p_user and u.day = d for update;
  if c >= p_limit then return query select false, c, 0, 'user'::text; return; end if;
  select coalesce(sum(u.count),0) into total from public.gs_ai_usage u where u.day = d;
  if p_global > 0 and total >= p_global then return query select false, c, greatest(p_limit - c, 0), 'global'::text; return; end if;
  update public.gs_ai_usage u set count = u.count + 1 where u.user_id = p_user and u.day = d;
  return query select true, c + 1, p_limit - c - 1, 'ok'::text;
end $$;

create or replace function public.gs_refund_ai(p_user uuid)
returns void language sql security definer set search_path = ''
as $$ update public.gs_ai_usage set count = greatest(count - 1, 0)
      where user_id = p_user and day = (now() at time zone 'Asia/Seoul')::date $$;

revoke all on function public.gs_consume_ai(uuid,int,int) from public, anon, authenticated;
revoke all on function public.gs_refund_ai(uuid) from public, anon, authenticated;
grant execute on function public.gs_consume_ai(uuid,int,int) to service_role;
grant execute on function public.gs_refund_ai(uuid) to service_role;
