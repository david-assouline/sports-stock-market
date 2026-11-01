-- Trade-ups count only gifted shares the player still has. Before this, the
-- count was every gift ever received minus trade-ups, sends and invite holds,
-- so a player could sell a gift, buy the team back cheaper and still trade
-- it up, and gifts from a season already paid out (holdings cleared) still
-- counted against shares bought in the new season.
-- Now, per team, everything is counted from the sport's last completed
-- payout, and shares sold since the first gift in that window reduce what's
-- left (sold shares count as gifted ones first). Trade-ups already made stay.
CREATE OR REPLACE FUNCTION public.gift_trade_up_shares(p_user uuid)
RETURNS TABLE(team_id uuid, tier text, price numeric, available integer)
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $function$
  WITH since AS (
    SELECT t.id AS team_id,
      COALESCE((SELECT max(sp.completed_at) FROM season_payouts sp
        WHERE sp.sport=t.sport AND sp.status='COMPLETED'), '-infinity'::timestamptz) AS at
    FROM teams t
  ),
  g AS (
    SELECT (r.share->>'teamId')::uuid AS team_id, sum((r.share->>'quantity')::int) AS q,
      min(r.created_at) AS first_at
    FROM game_rewards r JOIN since ON since.team_id=(r.share->>'teamId')::uuid
    WHERE r.user_id=p_user AND r.share IS NOT NULL AND r.seen_at IS NOT NULL
      AND r.kind<>'sent' AND r.created_at>since.at
    GROUP BY 1
  ),
  used AS (
    SELECT i.team_id, i.quantity AS q, i.created_at FROM game_trade_up_inputs i WHERE i.user_id=p_user
    UNION ALL
    SELECT x.team_id, x.quantity, x.created_at FROM game_share_sends x WHERE x.sender_id=p_user
    UNION ALL
    SELECT x.team_id, 1, x.created_at FROM invite_gift_shares x
      WHERE x.sender_id=p_user AND x.status<>'returned'
  ),
  u AS (
    SELECT used.team_id, sum(used.q) AS q FROM used JOIN since USING (team_id)
    WHERE used.created_at>since.at GROUP BY 1
  ),
  sold AS (
    SELECT tx.team_id, sum(tx.quantity) AS q
    FROM transactions tx JOIN g ON g.team_id=tx.team_id
    WHERE tx.user_id=p_user AND tx.type='SELL' AND tx.status='COMPLETED'
      AND tx.created_at>=g.first_at
    GROUP BY 1
  ),
  remaining AS (
    SELECT g.team_id, g.q-COALESCE(u.q,0)-COALESCE(sold.q,0) AS q
    FROM g LEFT JOIN u USING (team_id) LEFT JOIN sold USING (team_id)
  )
  SELECT h.team_id,gift_tier(tp.current_price),tp.current_price,
    LEAST(h.quantity,r.q)::int
  FROM holdings h
  JOIN remaining r ON r.team_id=h.team_id
  JOIN teams t ON t.id=h.team_id
  JOIN team_prices tp ON tp.team_id=h.team_id
  WHERE h.user_id=p_user AND NOT t.is_locked AND tp.current_price>=0.5
    AND NOT EXISTS(SELECT 1 FROM season_payouts sp WHERE sp.sport=t.sport AND sp.status='PENDING')
    AND LEAST(h.quantity,r.q)>0
$function$;

REVOKE ALL ON FUNCTION public.gift_trade_up_shares(uuid) FROM PUBLIC,anon,authenticated;
