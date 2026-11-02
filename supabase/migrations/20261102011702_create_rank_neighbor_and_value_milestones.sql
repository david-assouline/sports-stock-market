-- Home: who you're about to pass on this week's leaderboard, and how many
-- coins it takes. Ranked exactly like get_leaderboard('week'): % change from
-- the last snapshot before Monday (New York), with blocked players left out.
-- A followed player up to 3 ranks above is preferred over a stranger.
CREATE OR REPLACE FUNCTION public.get_rank_neighbor()
RETURNS TABLE (
  my_rank BIGINT,
  players BIGINT,
  my_gain NUMERIC,
  user_id UUID,
  username TEXT,
  their_rank BIGINT,
  their_gain NUMERIC,
  coins_to_pass NUMERIC,
  is_following BOOLEAN
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  WITH bounds AS (
    SELECT auth.uid() AS me,
      date_trunc('week', NOW() AT TIME ZONE 'America/New_York') AT TIME ZONE 'America/New_York' AS start_at
  ),
  vals AS (
    SELECT u.id, u.username AS uname, u.deposits,
      u.balance + COALESCE((
        SELECT SUM(h.quantity * tp.current_price)
        FROM holdings h JOIN team_prices tp ON tp.team_id = h.team_id
        WHERE h.user_id = u.id
      ), 0) AS tv
    FROM users u, bounds b
    -- Blocked players never show up as the one to pass.
    WHERE u.id = b.me OR NOT EXISTS (
      SELECT 1 FROM player_blocks pb
      WHERE (pb.blocker_id = b.me AND pb.blocked_id = u.id)
         OR (pb.blocker_id = u.id AND pb.blocked_id = b.me)
    )
  ),
  based AS (
    SELECT v.*, COALESCE(
        (SELECT ph.total_value FROM portfolio_history ph
          WHERE ph.user_id = v.id AND ph.snapshot_at <= b.start_at
          ORDER BY ph.snapshot_at DESC LIMIT 1),
        (SELECT ph.total_value FROM portfolio_history ph
          WHERE ph.user_id = v.id AND ph.snapshot_at > b.start_at AND ph.snapshot_at <= NOW()
          ORDER BY ph.snapshot_at ASC LIMIT 1),
        v.deposits
      ) AS base, b.me
    FROM vals v, bounds b
  ),
  scored AS (
    SELECT id, uname, me, tv, base,
      CASE WHEN base > 0 THEN round((tv - base) / base * 100, 2) ELSE 0 END AS g
    FROM based
  ),
  ranked AS (
    SELECT RANK() OVER (ORDER BY g DESC) AS rk, s.* FROM scored s
  ),
  mine AS (SELECT * FROM ranked WHERE id = me),
  above AS (
    SELECT r.*,
      EXISTS (SELECT 1 FROM follows f WHERE f.follower_id = r.me AND f.followee_id = r.id) AS following
    FROM ranked r, mine m
    WHERE r.id <> m.id AND r.g > m.g
  ),
  pick AS (
    SELECT a.* FROM above a, mine m
    ORDER BY
      -- A friend close above beats the stranger directly above.
      (a.following AND a.rk >= m.rk - 3) DESC,
      a.g ASC,
      public_username(a.uname)
    LIMIT 1
  )
  SELECT
    m.rk,
    (SELECT count(*) FROM ranked),
    m.g,
    p.id,
    public_username(p.uname),
    p.rk,
    p.g,
    -- Passing means a strictly higher % on the same base: one cent past their
    -- rate applied to my week's starting value.
    CASE WHEN p.id IS NULL OR m.base <= 0 THEN NULL
      ELSE GREATEST(0.01, ceil((m.base * (1 + p.g / 100) - m.tv) * 100) / 100 + 0.01) END,
    COALESCE(p.following, false)
  FROM mine m LEFT JOIN pick p ON true
$$;

REVOKE ALL ON FUNCTION public.get_rank_neighbor() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_rank_neighbor() TO authenticated;

CREATE OR REPLACE FUNCTION public.sync_game_layer(p_timezone text DEFAULT 'UTC'::text, p_record_open boolean DEFAULT false)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE uid UUID:=auth.uid(); s game_states%ROWTYPE; today DATE; visit DATE; row RECORD; tv NUMERIC; step RECORD; mark INT;
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'Sign in to earn rewards.'; END IF;
  PERFORM 1 FROM users WHERE id=uid FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Player not found.'; END IF;
  IF NOT EXISTS(SELECT 1 FROM pg_timezone_names WHERE name=p_timezone) THEN RAISE EXCEPTION 'Choose a valid timezone.'; END IF;
  INSERT INTO game_states(user_id,timezone) VALUES(uid,p_timezone) ON CONFLICT DO NOTHING;
  SELECT * INTO s FROM game_states WHERE user_id=uid FOR UPDATE;
  today:=(NOW() AT TIME ZONE s.timezone)::date;
  -- Stores today's featured game before the daily draw and the payload read it.
  PERFORM game_featured(today);
  IF p_record_open THEN
    INSERT INTO game_visits(user_id,day) VALUES(uid,today) ON CONFLICT DO NOTHING RETURNING day INTO visit;
    IF visit IS NOT NULL THEN
      SELECT * INTO step FROM game_streak_step(s.last_open_date,today,s.streak,s.freezes,s.repair_streak,s.repair_day);
      UPDATE game_states SET streak=step.streak,best_streak=GREATEST(best_streak,step.streak),
        freezes=step.freezes,repair_streak=step.repair_streak,repair_day=step.repair_day,last_open_date=today
      WHERE user_id=uid;
      IF step.freezes_used>0 AND step.streak>1 THEN
        PERFORM award_game_reward(uid,'freeze:'||today,'milestone','Streak saved',0,
          CASE WHEN step.freezes_used=1 THEN 'A freeze covered the day you missed.'
            ELSE 'Freezes covered the '||step.freezes_used||' days you missed.' END);
      END IF;
      IF step.restored THEN
        PERFORM award_game_reward(uid,'restore:'||today,'milestone','Streak restored',0,
          'Your '||step.streak||'-day streak is back.');
      END IF;
      PERFORM award_daily_share(uid,today,CASE WHEN step.streak%7=0 THEN 2 ELSE 1 END,step.streak);
    END IF;
  END IF;
  PERFORM track_game_progress(uid);
  PERFORM game_quest_refresh(uid);
  PERFORM offer_friend_pick(uid);
  -- A held invite share that's past 14 days (or its season) goes back.
  PERFORM invite_share_expire(uid);
  -- Completed weeks remain claimable. No cron or end-of-week login required.
  FOR row IN SELECT p.week,c.* FROM game_progress p JOIN game_challenges c ON c.key=p.challenge_key WHERE p.user_id=uid AND p.completed_at IS NOT NULL
    AND NOT EXISTS(SELECT 1 FROM game_rewards r WHERE r.user_id=uid AND r.key='challenge:'||p.week||':'||c.key) LOOP
    PERFORM award_share_openings(uid,'challenge:'||row.week||':'||row.key,'challenge',row.name,row.openings,row.reward,row.detail);
  END LOOP;
  FOR row IN SELECT b.* FROM game_earned_badges e JOIN game_badges b ON b.key=e.badge_key WHERE e.user_id=uid AND NOT EXISTS(SELECT 1 FROM game_rewards r WHERE r.user_id=uid AND r.key='badge:'||b.key) LOOP
    PERFORM award_share_openings(uid,'badge:'||row.key,'badge',row.name,row.openings,row.reward,row.detail);
  END LOOP;
  FOR row IN SELECT t.id,t.quantity,t.amount,team.full_name FROM transactions t JOIN teams team ON team.id=t.team_id
    WHERE t.user_id=uid AND t.status='COMPLETED' AND t.type IN ('CHAMPIONSHIP','SEASON_PAYOUT') AND t.amount>0 AND t.created_at>=s.created_at
    AND NOT EXISTS(SELECT 1 FROM game_rewards r WHERE r.user_id=uid AND r.key='season:'||t.id) LOOP
    PERFORM award_game_reward(uid,'season:'||row.id,'season','Season payout',0,row.quantity||' shares of '||row.full_name||' returned '||format_sc(row.amount)||'.');
  END LOOP;
  SELECT u.balance+COALESCE((SELECT sum(h.quantity*tp.current_price) FROM holdings h JOIN team_prices tp ON tp.team_id=h.team_id WHERE h.user_id=uid),0) INTO tv FROM users u WHERE u.id=uid;
  -- Round-number values are a moment of their own, once each. They replace the
  -- plain "new high" notice on the visit that crosses them.
  SELECT max(m) INTO mark FROM unnest(ARRAY[1500,2000,3000,5000,10000]) m WHERE tv>=m AND s.peak_value<m;
  IF mark IS NOT NULL AND s.last_open_date IS NOT NULL THEN
    PERFORM award_game_reward(uid,'value:'||mark,'milestone',to_char(mark,'FM99,999')||' club',0,'Your portfolio passed '||format_sc(mark)||' for the first time.');
  ELSIF tv>s.peak_value AND s.last_open_date IS NOT NULL THEN
    PERFORM award_game_reward(uid,'peak:'||round(tv,2),'milestone','New portfolio high',0,'Your portfolio reached '||format_sc(tv)||'.');
  END IF;
  UPDATE game_states SET peak_value=GREATEST(peak_value,tv) WHERE user_id=uid;
  RETURN get_game_layer();
END;
$function$;
