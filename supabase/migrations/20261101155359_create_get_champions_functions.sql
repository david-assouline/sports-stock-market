-- Public season result pages (/champions) need each finished season's champion,
-- when it was decided and how the champion's price got there. season_payouts
-- is service-only, so these read-only functions expose just that: totals, no
-- player rows.
--
-- A season ends at the champion's last finished game before the payout (late
-- payouts ran months after the title, and in between the price followed the
-- next season's odds). With no recorded game (football 2026 predates the score
-- sync) the end is unknown: NULL, and the page shows no price chart.
CREATE OR REPLACE FUNCTION public.season_result_end(p_team uuid, p_paid_at timestamptz)
 RETURNS timestamptz
 LANGUAGE sql
 STABLE
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT max(g.commence_time) FROM games g JOIN teams t ON t.id = p_team
  WHERE g.completed AND g.commence_time < p_paid_at
    AND (g.home_team = t.full_name OR g.away_team = t.full_name)
$function$;

CREATE OR REPLACE FUNCTION public.get_champions()
 RETURNS TABLE(sport text, season_year integer, champion_team_id uuid,
   decided_at timestamptz, winner_players integer, players integer,
   amount_paid numeric, payout_per_share numeric)
 LANGUAGE sql
 STABLE
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT sp.sport::text, sp.season_year, sp.champion_team_id,
    season_result_end(sp.champion_team_id, sp.completed_at),
    sp.total_winner_users, sp.total_users_affected, sp.total_amount_paid,
    sp.payout_per_share
  FROM season_payouts sp
  WHERE sp.status = 'COMPLETED'
  ORDER BY sp.completed_at DESC
$function$;

-- The champion's daily closing price through the end of the season, from the
-- sport's previous payout (or a year back). One row a day keeps a full season
-- under the 1000-row response cap.
CREATE OR REPLACE FUNCTION public.get_champion_prices(p_sport text, p_year integer)
 RETURNS TABLE(day date, price numeric)
 LANGUAGE sql
 STABLE
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  WITH season AS (
    SELECT sp.champion_team_id AS team_id,
      season_result_end(sp.champion_team_id, sp.completed_at) AS ends_at,
      GREATEST(
        COALESCE((SELECT max(p.completed_at) FROM season_payouts p
          WHERE p.sport = sp.sport AND p.status = 'COMPLETED'
            AND p.completed_at < sp.completed_at), '-infinity'),
        season_result_end(sp.champion_team_id, sp.completed_at) - interval '1 year'
      ) AS starts_at
    FROM season_payouts sp
    WHERE sp.sport::text = p_sport AND sp.season_year = p_year
      AND sp.status = 'COMPLETED'
  )
  SELECT DISTINCT ON (h.timestamp::date) h.timestamp::date, h.price
  FROM season s JOIN team_price_history h ON h.team_id = s.team_id
  WHERE h.timestamp > s.starts_at AND h.timestamp <= s.ends_at + interval '1 day'
  ORDER BY h.timestamp::date, h.timestamp DESC
$function$;

REVOKE ALL ON FUNCTION public.season_result_end(uuid, timestamptz) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_champions() TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_champion_prices(text, integer) TO anon, authenticated;
