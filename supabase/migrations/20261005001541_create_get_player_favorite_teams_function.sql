-- Favorite teams for a batch of players (leaderboard, search, follow lists),
-- so their avatars can wear their team colors. Same shape and limits as
-- get_player_avatars; players without a favorite team are left out.
-- A separate function so app builds that read get_player_avatars keep working.
CREATE FUNCTION public.get_player_favorite_teams(p_user_ids UUID[])
RETURNS JSONB LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sign in to view players'; END IF;
  IF cardinality(p_user_ids)>500 THEN RAISE EXCEPTION 'Too many players requested'; END IF;
  RETURN (SELECT COALESCE(jsonb_object_agg(id::text,favorite_team_id),'{}'::jsonb)
    FROM users WHERE id=ANY(p_user_ids) AND favorite_team_id IS NOT NULL);
END;
$$;
REVOKE ALL ON FUNCTION public.get_player_favorite_teams(UUID[]) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.get_player_favorite_teams(UUID[]) TO authenticated;
