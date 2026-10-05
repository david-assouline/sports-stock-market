-- 50 Sporty Coins the first time a player picks a favorite team (Edit
-- profile or onboarding). Paid through the game reward system, so the
-- unique (user_id, key) makes it once per player: clearing and re-picking
-- pays nothing, and the app shows the usual reward celebration.
CREATE OR REPLACE FUNCTION public.set_favorite_team(p_team_id UUID)
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sign in to edit your account' USING ERRCODE='P0001'; END IF;
  IF p_team_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM teams WHERE id=p_team_id) THEN
    RAISE EXCEPTION 'Choose an available team.' USING ERRCODE='P0001';
  END IF;
  -- The UPDATE holds the user's row lock, which award_game_reward expects.
  UPDATE users SET favorite_team_id=p_team_id WHERE id=auth.uid();
  IF NOT FOUND THEN RAISE EXCEPTION 'Account profile not found'; END IF;
  IF p_team_id IS NOT NULL THEN
    PERFORM award_game_reward(auth.uid(),'favorite-team','milestone','My team picked',50,
      'You picked your team. Here''s 50 Sporty Coins.');
  END IF;
  RETURN get_account_profile();
END;
$$;
REVOKE ALL ON FUNCTION public.set_favorite_team(UUID) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.set_favorite_team(UUID) TO authenticated;
