-- MOCK DATA: Populate portfolio_history for user kingassou (4defaa27-cea2-4f98-a5d9-d74e1dfe3bbb)
-- Creates daily snapshots from Feb 2 through Feb 5 2026 showing realistic portfolio progression

DO $$
DECLARE
  v_user_id UUID := '4defaa27-cea2-4f98-a5d9-d74e1dfe3bbb';
  v_deposits DECIMAL := 10000.00;
  v_current_breakdown JSONB;
  v_current_holdings_value DECIMAL;
  v_current_total_cost DECIMAL;
BEGIN
  -- Build the current breakdown from actual holdings
  SELECT
    COALESCE(jsonb_agg(jsonb_build_object(
      'team_id', h.team_id,
      'team_name', t.full_name,
      'value', h.quantity * tp.current_price,
      'gain_loss', (h.quantity * tp.current_price) - h.total_cost
    )), '[]'::jsonb),
    COALESCE(SUM(h.quantity * tp.current_price), 0),
    COALESCE(SUM(h.total_cost), 0)
  INTO v_current_breakdown, v_current_holdings_value, v_current_total_cost
  FROM holdings h
  JOIN teams t ON t.id = h.team_id
  JOIN team_prices tp ON tp.team_id = h.team_id
  WHERE h.user_id = v_user_id;

  -- Delete any existing mock snapshots for this user
  DELETE FROM portfolio_history WHERE user_id = v_user_id;

  -- Day 1: Feb 2 - Just signed up, all cash
  INSERT INTO portfolio_history (user_id, total_value, cash_balance, holdings_value, unrealized_gain_loss, unrealized_gain_loss_percent, breakdown, snapshot_at)
  VALUES (v_user_id, 10000.00, 10000.00, 0.00, 0.00, 0.0000, '[]'::jsonb, '2026-02-02 07:00:00+00');

  -- Day 2: Feb 3 - Started buying, portfolio slightly down from fees/spread
  INSERT INTO portfolio_history (user_id, total_value, cash_balance, holdings_value, unrealized_gain_loss, unrealized_gain_loss_percent, breakdown, snapshot_at)
  VALUES (v_user_id, 9940.00, 7200.00, 2740.00, -60.00, -0.6000, '[]'::jsonb, '2026-02-03 07:00:00+00');

  -- Day 3: Feb 4 - More trades, portfolio recovering
  INSERT INTO portfolio_history (user_id, total_value, cash_balance, holdings_value, unrealized_gain_loss, unrealized_gain_loss_percent, breakdown, snapshot_at)
  VALUES (v_user_id, 10085.00, 5500.00, 4585.00, 85.00, 0.8500, '[]'::jsonb, '2026-02-04 07:00:00+00');

  -- Day 4: Feb 5 - Current state (use real holdings data)
  INSERT INTO portfolio_history (user_id, total_value, cash_balance, holdings_value, unrealized_gain_loss, unrealized_gain_loss_percent, breakdown, snapshot_at)
  VALUES (
    v_user_id,
    4672.00 + v_current_holdings_value,
    4672.00,
    v_current_holdings_value,
    (4672.00 + v_current_holdings_value) - v_deposits,
    CASE WHEN v_deposits > 0 THEN ((4672.00 + v_current_holdings_value - v_deposits) / v_deposits) * 100 ELSE 0 END,
    v_current_breakdown,
    '2026-02-05 07:00:00+00'
  );
END $$;
