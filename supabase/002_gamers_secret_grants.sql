-- Applied to Supabase project "Daily flow" on 2027-01-01 as migration gamers_secret_grants.
-- Why: this project does not give new tables default privileges, so signed-in users got
-- "permission denied for table gs_profiles". Row-level security policies still decide which rows.
grant select, insert, delete on public.gs_clan_invites to authenticated;
grant select, insert, delete on public.gs_clan_members to authenticated;
grant select, insert, update, delete on public.gs_clans to authenticated;
grant select, insert, update, delete on public.gs_friendships to authenticated;
grant select on public.gs_game_catalog to authenticated;
grant select, insert, update on public.gs_profiles to authenticated;
grant select, insert, update, delete on public.gs_session_notes to authenticated;
grant select, insert, update, delete on public.gs_session_players to authenticated;
grant select, insert, update, delete on public.gs_sessions to authenticated;
grant select, insert, update, delete on public.gs_user_games to authenticated;
grant select, insert, update, delete on
  public.gs_clan_invites, public.gs_clan_members, public.gs_clans, public.gs_friendships,
  public.gs_game_catalog, public.gs_profiles, public.gs_session_notes, public.gs_session_players,
  public.gs_sessions, public.gs_user_games to service_role;
