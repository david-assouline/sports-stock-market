-- Public sporting results only; batch reads keep discovery cards to one request.
CREATE INDEX idx_games_completed_home_result
  ON public.games(sport_title, lower(home_team), commence_time DESC, id DESC)
  WHERE completed;
CREATE INDEX idx_games_completed_away_result
  ON public.games(sport_title, lower(away_team), commence_time DESC, id DESC)
  WHERE completed;

CREATE FUNCTION public.get_team_latest_results(p_team_ids uuid[])
RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = ''
AS $$
DECLARE v_result jsonb;
BEGIN
  IF p_team_ids IS NULL OR cardinality(p_team_ids) > 12 THEN
    RAISE EXCEPTION 'Request at most 12 teams.' USING ERRCODE = '22023';
  END IF;

  SELECT coalesce(jsonb_agg(jsonb_build_object(
    'team_id', t.id, 'id', g.id, 'commence_time', g.commence_time,
    'home_team', g.home_team, 'away_team', g.away_team, 'scores', g.scores
  ) ORDER BY g.commence_time DESC, g.id DESC, t.id), '[]'::jsonb)
  INTO v_result
  FROM public.teams t
  CROSS JOIN LATERAL (
    SELECT game.id, game.commence_time, game.home_team, game.away_team, game.scores
    FROM public.games game
    WHERE game.completed AND game.commence_time <= now()
      AND game.sport_title = t.sport::text
      AND (lower(game.home_team) = lower(t.full_name)
        OR lower(game.away_team) = lower(t.full_name))
      -- Only a final score for both sides qualifies; missing/invalid results
      -- must not displace the team's previous usable completed game.
      AND EXISTS (
        SELECT 1 FROM jsonb_array_elements(
          CASE WHEN jsonb_typeof(game.scores) = 'array' THEN game.scores ELSE '[]'::jsonb END
        ) score
        WHERE score ->> 'name' = game.home_team AND score ->> 'score' ~ '^[0-9]+$'
      )
      AND EXISTS (
        SELECT 1 FROM jsonb_array_elements(
          CASE WHEN jsonb_typeof(game.scores) = 'array' THEN game.scores ELSE '[]'::jsonb END
        ) score
        WHERE score ->> 'name' = game.away_team AND score ->> 'score' ~ '^[0-9]+$'
      )
    ORDER BY game.commence_time DESC, game.id DESC
    LIMIT 1
  ) g
  WHERE t.id = ANY(p_team_ids);
  RETURN v_result;
END;
$$;

REVOKE ALL ON FUNCTION public.get_team_latest_results(uuid[]) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_team_latest_results(uuid[]) TO anon, authenticated;
