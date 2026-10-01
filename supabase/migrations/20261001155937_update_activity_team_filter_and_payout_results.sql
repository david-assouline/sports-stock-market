DROP FUNCTION public.get_player_activity(UUID,TEXT,TIMESTAMPTZ,UUID,INTEGER);
CREATE FUNCTION public.get_player_activity(p_user_id UUID DEFAULT auth.uid(),p_kind TEXT DEFAULT 'all',
  p_before TIMESTAMPTZ DEFAULT NULL,p_before_id UUID DEFAULT NULL,p_limit INTEGER DEFAULT 30,p_team_id UUID DEFAULT NULL)
RETURNS JSONB LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
DECLARE result JSONB;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sign in to view game activity'; END IF;
  IF p_kind NOT IN ('all','trades','seasons') OR (p_before IS NULL)<>(p_before_id IS NULL) THEN RAISE EXCEPTION 'Invalid activity filter or cursor'; END IF;
  SELECT COALESCE(jsonb_agg(row ORDER BY row.created_at DESC,row.id DESC),'[]'::jsonb) INTO result FROM (
    SELECT t.id,t.type,t.quantity,t.price_per_share,t.amount,t.fee,t.balance_after,t.status,t.created_at,
      t.cost_basis,t.realized_pnl,t.team_id,t.season_payout_id,x.full_name AS team_name,x.sport,
      s.season_year,c.full_name AS champion_name,
      CASE WHEN t.type='DEPOSIT' AND t.description='Fresh start: balance set to 1,000 SC for the relaunch' THEN true ELSE false END AS fresh_start
    FROM transactions t LEFT JOIN teams x ON x.id=t.team_id
    LEFT JOIN season_payouts s ON s.id=t.season_payout_id
    LEFT JOIN teams c ON c.id=s.champion_team_id
    WHERE t.user_id=p_user_id
      AND (p_team_id IS NULL OR t.team_id=p_team_id)
      AND (p_kind='all' OR (p_kind='trades' AND t.type IN ('BUY','SELL'))
        OR (p_kind='seasons' AND t.type IN ('CHAMPIONSHIP','EXPIRY','SEASON_PAYOUT')))
      AND (p_before IS NULL OR (t.created_at,t.id)<(p_before,p_before_id))
    ORDER BY t.created_at DESC,t.id DESC LIMIT LEAST(GREATEST(p_limit,1),100)
  ) row;
  RETURN result;
END;
$$;

REVOKE ALL ON FUNCTION public.get_player_activity(UUID,TEXT,TIMESTAMPTZ,UUID,INTEGER,UUID) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.get_player_activity(UUID,TEXT,TIMESTAMPTZ,UUID,INTEGER,UUID) TO authenticated;

-- Completed season announcements are public gameplay data; administrative fields stay private.
CREATE FUNCTION public.get_season_results(p_limit INTEGER DEFAULT 12)
RETURNS JSONB LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
DECLARE result JSONB;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sign in to view season results'; END IF;
  SELECT COALESCE(jsonb_agg(row ORDER BY row.completed_at DESC),'[]'::jsonb) INTO result FROM (
    SELECT s.id,s.sport,s.season_year,s.payout_per_share,s.completed_at,
      c.full_name AS champion_name
    FROM season_payouts s JOIN teams c ON c.id=s.champion_team_id
    WHERE s.status='COMPLETED' ORDER BY s.completed_at DESC LIMIT LEAST(GREATEST(p_limit,1),50)
  ) row;
  RETURN result;
END;
$$;
REVOKE ALL ON FUNCTION public.get_season_results(INTEGER) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.get_season_results(INTEGER) TO authenticated;
