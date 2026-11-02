-- Season Wrapped: one player's season in a sport, from the payout that ended
-- it. The season runs from the sport's previous completed payout to this one.
-- NULL when the player had no part in it (no trades in the window and no
-- settled shares), so the app can say so instead of showing zeros.
CREATE OR REPLACE FUNCTION public.get_season_wrapped(p_payout UUID)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_me UUID := auth.uid();
  v_payout season_payouts%ROWTYPE;
  v_start TIMESTAMPTZ;
  v_result JSONB;
BEGIN
  IF v_me IS NULL THEN RAISE EXCEPTION 'Sign in to see your season.'; END IF;
  SELECT * INTO v_payout FROM season_payouts WHERE id = p_payout AND status = 'COMPLETED';
  IF NOT FOUND THEN RETURN NULL; END IF;
  SELECT max(completed_at) INTO v_start FROM season_payouts
  WHERE sport = v_payout.sport AND status = 'COMPLETED' AND completed_at < v_payout.completed_at;
  v_start := COALESCE(v_start, '-infinity'::timestamptz);

  WITH trades AS (
    SELECT tx.*, t.full_name, t.team_abbreviation AS ticker
    FROM transactions tx JOIN teams t ON t.id = tx.team_id
    WHERE tx.user_id = v_me AND t.sport = v_payout.sport
      AND tx.type IN ('BUY', 'SELL') AND tx.status = 'COMPLETED'
      AND tx.created_at > v_start AND tx.created_at <= v_payout.completed_at
  ),
  settled AS (
    SELECT tx.*, t.full_name, t.team_abbreviation AS ticker
    FROM transactions tx JOIN teams t ON t.id = tx.team_id
    WHERE tx.user_id = v_me AND tx.season_payout_id = p_payout
  ),
  -- Teams bought this season and teams still held at the end (gifts and
  -- draws included), by the larger of the two share counts.
  backed AS (
    SELECT full_name, ticker, GREATEST(
        COALESCE(sum(quantity) FILTER (WHERE src = 'bought'), 0),
        COALESCE(sum(quantity) FILTER (WHERE src = 'held'), 0)) AS shares
    FROM (
      SELECT full_name, ticker, quantity, 'bought' AS src FROM trades WHERE type = 'BUY'
      UNION ALL
      SELECT full_name, ticker, quantity, 'held' FROM settled
    ) x
    GROUP BY 1, 2
    ORDER BY 3 DESC, 1 LIMIT 5
  ),
  field AS (
    SELECT count(DISTINCT user_id) AS players,
      count(DISTINCT user_id) FILTER (WHERE type = 'CHAMPIONSHIP') AS winners
    FROM transactions WHERE season_payout_id = p_payout
  )
  SELECT CASE WHEN NOT EXISTS (SELECT 1 FROM trades) AND NOT EXISTS (SELECT 1 FROM settled) THEN NULL
  ELSE jsonb_build_object(
    'payout_id', v_payout.id,
    'sport', v_payout.sport,
    'season_year', v_payout.season_year,
    'completed_at', v_payout.completed_at,
    'champion', (SELECT jsonb_build_object('id', t.id, 'name', t.full_name, 'ticker', t.team_abbreviation,
        'color', t.color, 'secondary', t.secondary_color)
      FROM teams t WHERE t.id = v_payout.champion_team_id),
    'won_shares', COALESCE((SELECT sum(quantity) FROM settled WHERE type = 'CHAMPIONSHIP'), 0),
    'won_amount', COALESCE((SELECT sum(amount) FROM settled WHERE type = 'CHAMPIONSHIP'), 0),
    'retired_shares', COALESCE((SELECT sum(quantity) FROM settled WHERE type = 'EXPIRY'), 0),
    'trades', (SELECT count(*) FROM trades),
    'teams_backed', COALESCE((SELECT jsonb_agg(jsonb_build_object('name', full_name, 'ticker', ticker, 'shares', shares)) FROM backed), '[]'::jsonb),
    'best_sale', (SELECT jsonb_build_object('team', full_name, 'gain', realized_pnl, 'at', created_at)
      FROM trades WHERE type = 'SELL' AND realized_pnl > 0 ORDER BY realized_pnl DESC LIMIT 1),
    -- Sales plus settlement, both net of what the shares cost.
    'net_pnl', round(COALESCE((SELECT sum(realized_pnl) FROM trades WHERE type = 'SELL'), 0)
      + COALESCE((SELECT sum(realized_pnl) FROM settled), 0), 2),
    'players', f.players,
    'champion_holders_pct', CASE WHEN f.players > 0 THEN round(100.0 * f.winners / f.players) ELSE 0 END
  ) END
  INTO v_result
  FROM field f;
  RETURN v_result;
END;
$$;

REVOKE ALL ON FUNCTION public.get_season_wrapped(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_season_wrapped(UUID) TO authenticated;
