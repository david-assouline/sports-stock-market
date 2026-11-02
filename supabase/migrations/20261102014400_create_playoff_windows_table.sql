-- Playoff series, built from the games feed (it has no playoff flag or
-- bracket). Each sport's postseason window is kept here, one row a season
-- (season_year as in season_payouts: 2026 is the 2025-26 hockey season).
-- Games between the same two teams inside the window make a series.
CREATE TABLE public.playoff_windows (
  sport sport NOT NULL,
  season_year INTEGER NOT NULL,
  starts_at TIMESTAMPTZ NOT NULL,
  ends_at TIMESTAMPTZ NOT NULL,
  PRIMARY KEY (sport, season_year),
  CHECK (ends_at > starts_at)
);
ALTER TABLE public.playoff_windows ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone can view playoff windows" ON public.playoff_windows FOR SELECT USING (true);

-- 2026 from the games played; later seasons approximate, widen as schedules land.
INSERT INTO public.playoff_windows (sport, season_year, starts_at, ends_at) VALUES
  ('NHL', 2026, '2026-04-18 00:00-04', '2026-06-30 00:00-04'),
  ('NBA', 2026, '2026-04-18 00:00-04', '2026-06-30 00:00-04'),
  ('MLB', 2026, '2026-09-29 00:00-04', '2026-11-01 00:00-04'),
  ('NFL', 2027, '2027-01-08 00:00-05', '2027-02-20 00:00-05'),
  ('NHL', 2027, '2027-04-17 00:00-04', '2027-06-30 00:00-04'),
  ('NBA', 2027, '2027-04-17 00:00-04', '2027-06-30 00:00-04'),
  ('MLB', 2027, '2027-09-28 00:00-04', '2027-11-10 00:00-05');

-- Sports whose playoffs are on now (for the Market banner and team pages).
CREATE OR REPLACE FUNCTION public.get_live_playoffs()
RETURNS TABLE (sport sport, season_year INTEGER)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT pw.sport, pw.season_year FROM playoff_windows pw
  JOIN sport_settings ss ON ss.sport = pw.sport AND ss.is_active
  WHERE now() BETWEEN pw.starts_at AND pw.ends_at
$$;

-- A sport's series for one postseason (the latest started one by default).
-- A series is over once a team reaches the wins a round needs (4 in hockey
-- and basketball, 1 in football), either team has moved on to a new
-- opponent, or 4 days pass with no game scheduled (baseball's round lengths
-- vary, so it relies on the last two). Pairs with no result at all are
-- scheduled games that never happened ("if necessary") and are left out.
CREATE OR REPLACE FUNCTION public.get_playoff_series(p_sport sport, p_season INTEGER DEFAULT NULL)
RETURNS JSONB
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  WITH win AS (
    SELECT * FROM playoff_windows
    WHERE sport = p_sport AND (p_season IS NULL OR season_year = p_season) AND starts_at <= now()
    ORDER BY starts_at DESC LIMIT 1
  ),
  g AS (
    SELECT gm.*,
      LEAST(gm.home_team, gm.away_team) AS team_a,
      GREATEST(gm.home_team, gm.away_team) AS team_b,
      (SELECT (s->>'score')::numeric FROM jsonb_array_elements(gm.scores) s WHERE s->>'name' = gm.home_team LIMIT 1) AS home_score,
      (SELECT (s->>'score')::numeric FROM jsonb_array_elements(gm.scores) s WHERE s->>'name' = gm.away_team LIMIT 1) AS away_score
    FROM games gm, win w
    WHERE gm.sport_title = p_sport::text AND gm.commence_time BETWEEN w.starts_at AND w.ends_at
  ),
  series AS (
    SELECT team_a, team_b,
      count(*) FILTER (WHERE completed AND ((home_team = team_a AND home_score > away_score) OR (away_team = team_a AND away_score > home_score))) AS wins_a,
      count(*) FILTER (WHERE completed AND ((home_team = team_b AND home_score > away_score) OR (away_team = team_b AND away_score > home_score))) AS wins_b,
      min(commence_time) AS first_game,
      max(commence_time) FILTER (WHERE completed) AS last_game,
      min(commence_time) FILTER (WHERE NOT completed AND commence_time > now()) AS next_game
    FROM g GROUP BY team_a, team_b
  ),
  judged AS (
    SELECT s.*,
      GREATEST(s.wins_a, s.wins_b) >= CASE p_sport WHEN 'NFL' THEN 1 WHEN 'MLB' THEN 99 ELSE 4 END
      OR EXISTS (SELECT 1 FROM g WHERE g.commence_time > s.first_game
        AND (g.team_a, g.team_b) <> (s.team_a, s.team_b)
        AND (s.team_a IN (g.home_team, g.away_team) OR s.team_b IN (g.home_team, g.away_team)))
      OR (s.next_game IS NULL AND s.last_game < now() - INTERVAL '4 days')
      OR (SELECT ends_at FROM win) < now() AS over
    FROM series s
    WHERE s.wins_a + s.wins_b > 0 OR s.next_game IS NOT NULL
  )
  SELECT jsonb_build_object(
    'sport', p_sport,
    'season_year', (SELECT season_year FROM win),
    'starts_at', (SELECT starts_at FROM win),
    'ends_at', (SELECT ends_at FROM win),
    'live', (SELECT now() BETWEEN starts_at AND ends_at FROM win),
    'series', COALESCE(jsonb_agg(jsonb_build_object(
      'teams', jsonb_build_array(
        jsonb_build_object('name', j.team_a, 'wins', j.wins_a, 'id', ta.id, 'ticker', ta.team_abbreviation,
          'team_name', ta.team_name, 'color', ta.color, 'secondary', ta.secondary_color, 'price', pa.current_price),
        jsonb_build_object('name', j.team_b, 'wins', j.wins_b, 'id', tb.id, 'ticker', tb.team_abbreviation,
          'team_name', tb.team_name, 'color', tb.color, 'secondary', tb.secondary_color, 'price', pb.current_price)),
      'over', j.over,
      'first_game', j.first_game,
      'last_game', j.last_game,
      'next_game', j.next_game
    ) ORDER BY j.over, COALESCE(j.last_game, j.first_game) DESC), '[]'::jsonb)
  )
  FROM judged j
  LEFT JOIN teams ta ON ta.full_name = j.team_a AND ta.sport = p_sport
  LEFT JOIN teams tb ON tb.full_name = j.team_b AND tb.sport = p_sport
  LEFT JOIN team_prices pa ON pa.team_id = ta.id
  LEFT JOIN team_prices pb ON pb.team_id = tb.id
  WHERE EXISTS (SELECT 1 FROM win)
$$;

REVOKE ALL ON FUNCTION public.get_live_playoffs(), public.get_playoff_series(sport, INTEGER) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_live_playoffs(), public.get_playoff_series(sport, INTEGER) TO anon, authenticated;
