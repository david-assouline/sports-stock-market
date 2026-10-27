-- Backlog #14 (featured matchup) and the shared gift writer for #10 and #22.
--
-- Featured matchup: each slate day (America/New_York date) the server picks
-- one game, the highest combined price among that day's football games, else
-- among any sport's. The pick is stored the first time anyone needs it, so it
-- never moves during the day. In that day's daily and quest gift draws both
-- teams carry weight 3 (3x as likely as any other team in the same draw). The
-- draw is a weighted race (-ln(u)/weight), and the snapshot records the
-- boosted team ids, the weight and the weighted tier totals, so the odds line
-- and the reel show exactly what was drawn from.
--
-- gift_insert: the part of grant_share_opening that writes a gift for a known
-- team (reward row, holdings, zero-coin BONUS). Guest gifts, friend picks and
-- sent shares grant a team chosen earlier, so they share it. Kinds:
--   quest  daily quest bonus and the monthly quest badge gift
--   guest  the gift a guest opened before signing up
--   pick   a friend pick (one of five face-down teams)
--   sent   a gifted share sent by a mutual follow
-- 'sent' and 'pick' are not draws from the player's own gift track, so they
-- don't use up the Epic-first gifts and don't move the bad-luck meter.

ALTER TABLE public.game_rewards DROP CONSTRAINT game_rewards_kind_check;
ALTER TABLE public.game_rewards ADD CONSTRAINT game_rewards_kind_check
  CHECK (kind IN ('daily','challenge','badge','milestone','season','referral','tradeup','quest','guest','pick','sent'));
ALTER TABLE public.game_rewards DROP CONSTRAINT game_rewards_share_valid;
ALTER TABLE public.game_rewards ADD CONSTRAINT game_rewards_share_valid CHECK (
  (share IS NULL AND share_value IS NULL) OR
  (share IS NOT NULL AND share_value IS NOT NULL
    AND kind IN ('daily','challenge','badge','referral','tradeup','quest','guest','pick','sent') AND amount=0
    AND share_value>=0.5 AND jsonb_typeof(share)='object'
    AND share ?& ARRAY['teamId','ticker','teamName','league','color','secondary','quantity','value']
    AND (share->>'quantity')::int>=1 AND (share->>'value')::numeric=share_value)
);

CREATE TABLE public.game_featured_days (
  day DATE PRIMARY KEY,
  game_id TEXT NOT NULL,
  home_team_id UUID NOT NULL REFERENCES public.teams(id) ON DELETE CASCADE,
  away_team_id UUID NOT NULL REFERENCES public.teams(id) ON DELETE CASCADE,
  kickoff TIMESTAMPTZ NOT NULL,
  weight SMALLINT NOT NULL DEFAULT 3 CHECK (weight BETWEEN 1 AND 5),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
ALTER TABLE public.game_featured_days ENABLE ROW LEVEL SECURITY;
CREATE POLICY game_featured_days_read ON public.game_featured_days FOR SELECT TO authenticated USING (true);
REVOKE ALL ON public.game_featured_days FROM anon,authenticated;
GRANT SELECT ON public.game_featured_days TO authenticated;

-- The featured game for a slate day, picked and stored on first use. Only
-- yesterday, today and tomorrow (New York) are ever picked; other days only
-- read. No game that day: NULL, and nothing is stored so a later schedule
-- sync can still produce one.
CREATE OR REPLACE FUNCTION public.game_featured(p_day DATE)
RETURNS public.game_featured_days
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE f game_featured_days%ROWTYPE; slate DATE:=(NOW() AT TIME ZONE 'America/New_York')::date; g RECORD;
BEGIN
  IF p_day IS NULL THEN RETURN NULL; END IF;
  SELECT * INTO f FROM game_featured_days WHERE day=p_day;
  IF FOUND THEN RETURN f; END IF;
  IF p_day NOT BETWEEN slate-1 AND slate+1 THEN RETURN NULL; END IF;
  SELECT gm.id,gm.commence_time,h.id AS home_id,a.id AS away_id INTO g
  FROM games gm
  JOIN teams h ON h.sport::text=gm.sport_title AND lower(h.full_name)=lower(gm.home_team)
  JOIN teams a ON a.sport::text=gm.sport_title AND lower(a.full_name)=lower(gm.away_team)
  JOIN team_prices hp ON hp.team_id=h.id
  JOIN team_prices ap ON ap.team_id=a.id
  JOIN sport_settings ss ON ss.sport=h.sport AND ss.is_active
  WHERE (gm.commence_time AT TIME ZONE 'America/New_York')::date=p_day
  ORDER BY (gm.sport_title='NFL') DESC, hp.current_price+ap.current_price DESC, gm.commence_time, gm.id
  LIMIT 1;
  IF NOT FOUND THEN RETURN NULL; END IF;
  INSERT INTO game_featured_days(day,game_id,home_team_id,away_team_id,kickoff)
  VALUES(p_day,g.id,g.home_id,g.away_id,g.commence_time) ON CONFLICT(day) DO NOTHING;
  SELECT * INTO f FROM game_featured_days WHERE day=p_day;
  RETURN f;
END;
$$;
REVOKE ALL ON FUNCTION public.game_featured(DATE) FROM PUBLIC,anon,authenticated;

-- Writes one gift of a known team at its current price. Returns the reward
-- id, or NULL when this key was already paid. `p_extra` adds draw details to
-- the snapshot (never overrides the team fields). `p_seen` marks a gift the
-- player already watched open (guest gift, friend pick).
CREATE OR REPLACE FUNCTION public.gift_insert(p_user UUID,p_key TEXT,p_kind TEXT,p_name TEXT,p_quantity INTEGER,
  p_team UUID,p_extra JSONB DEFAULT '{}'::jsonb,p_seen BOOLEAN DEFAULT false)
RETURNS UUID
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE team RECORD; balance_now NUMERIC; reward_id UUID; tx UUID; snapshot JSONB;
BEGIN
  SELECT balance INTO balance_now FROM users WHERE id=p_user FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Player not found.'; END IF;
  IF p_quantity<1 THEN RAISE EXCEPTION 'A gift needs at least one share.'; END IF;
  SELECT t.*,tp.current_price INTO team FROM teams t JOIN team_prices tp ON tp.team_id=t.id
  WHERE t.id=p_team FOR SHARE OF t,tp;
  IF NOT FOUND THEN RAISE EXCEPTION 'Team not found.'; END IF;
  snapshot:=COALESCE(p_extra,'{}'::jsonb)||jsonb_build_object('teamId',team.id,'ticker',team.team_abbreviation,
    'teamName',team.full_name,'league',team.sport,'color',team.color,
    'secondary',team.secondary_color,'quantity',p_quantity,'price',team.current_price,
    'value',team.current_price*p_quantity);
  -- Daily, invite, trade-up, quest, guest, pick and sent gifts land straight
  -- in the inbox; challenge and badge gifts wait on their chip until claimed.
  -- clock_timestamp keeps gifts granted in one sync in the order drawn.
  INSERT INTO game_rewards(user_id,key,kind,name,amount,detail,share_value,share,claimed_at,seen_at,created_at)
  VALUES(p_user,p_key,p_kind,p_name,0,
    CASE WHEN p_kind='sent' THEN 'One share of '||team.full_name||' from '||p_name||' was added to your portfolio.'
      WHEN p_quantity=1 THEN 'One free share of '||team.full_name||' was added to your portfolio.'
      ELSE p_quantity||' free shares of '||team.full_name||' were added to your portfolio.' END,
    team.current_price*p_quantity,snapshot,
    CASE WHEN p_kind IN ('daily','referral','tradeup','quest','guest','pick','sent') THEN NOW() END,
    CASE WHEN p_seen THEN NOW() END,clock_timestamp())
  ON CONFLICT(user_id,key) DO NOTHING RETURNING id INTO reward_id;
  IF reward_id IS NULL THEN RETURN NULL; END IF;
  INSERT INTO holdings(user_id,team_id,sport,quantity,average_cost,total_cost)
  VALUES(p_user,team.id,team.sport,p_quantity,team.current_price,team.current_price*p_quantity)
  ON CONFLICT(user_id,team_id) DO UPDATE SET
    quantity=holdings.quantity+EXCLUDED.quantity,
    total_cost=holdings.total_cost+EXCLUDED.total_cost,
    average_cost=round((holdings.total_cost+EXCLUDED.total_cost)/(holdings.quantity+EXCLUDED.quantity),2),
    last_updated_at=NOW();
  -- A zero-coin BONUS records the asset without pretending it was a paid trade.
  INSERT INTO transactions(user_id,type,team_id,quantity,price_per_share,amount,balance_after,fee,description,status)
  VALUES(p_user,'BONUS',team.id,p_quantity,team.current_price,0,balance_now,0,
    CASE p_kind WHEN 'daily' THEN 'Daily free share' WHEN 'referral' THEN 'Invite bonus'
      WHEN 'quest' THEN 'Daily quests' WHEN 'guest' THEN 'Welcome gift' WHEN 'pick' THEN 'Friend pick'
      WHEN 'sent' THEN 'Gift from '||p_name ELSE 'Game reward: '||p_name END
      ||': '||p_quantity||CASE WHEN p_quantity=1 THEN ' share of ' ELSE ' shares of ' END
      ||team.full_name||' at '||format_sc(team.current_price),'COMPLETED')
  RETURNING id INTO tx;
  UPDATE game_rewards SET transaction_id=tx WHERE id=reward_id;
  RETURN reward_id;
END;
$$;
REVOKE ALL ON FUNCTION public.gift_insert(UUID,TEXT,TEXT,TEXT,INTEGER,UUID,JSONB,BOOLEAN) FROM PUBLIC,anon,authenticated;

CREATE OR REPLACE FUNCTION public.grant_share_opening(p_user UUID,p_key TEXT,p_kind TEXT,p_name TEXT,
  p_quantity INTEGER DEFAULT 1,p_tier TEXT DEFAULT NULL)
RETURNS BOOLEAN
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE gift RECORD; floor_price NUMERIC:=0.5; extra JSONB;
  gifts INTEGER; misses INTEGER; luck INTEGER; guaranteed BOOLEAN:=false;
  f game_featured_days%ROWTYPE; boosted UUID[]:='{}'; w INTEGER:=1;
BEGIN
  -- Callers cannot race a trade or another grant.
  PERFORM 1 FROM users WHERE id=p_user FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Player not found.'; END IF;
  IF p_quantity<1 THEN RAISE EXCEPTION 'A gift needs at least one share.'; END IF;
  IF EXISTS(SELECT 1 FROM game_rewards WHERE user_id=p_user AND key=p_key) THEN RETURN false; END IF;
  -- A player's first three gifts come from Epic-or-better teams. After that,
  -- the 5th gift in a row without Epic+ is guaranteed Epic+ (bad-luck
  -- protection). `luck` counts this gift: 1 means this one is guaranteed.
  -- A trade-up names its tier instead: a uniform draw over that tier only.
  SELECT count(*) INTO gifts FROM game_rewards WHERE user_id=p_user AND share IS NOT NULL AND kind NOT IN ('sent','pick');
  IF p_tier IS NOT NULL THEN
    IF p_tier NOT IN ('common','rare','epic','elite','legendary') THEN RAISE EXCEPTION 'Unknown tier.'; END IF;
  ELSIF gifts<3 THEN
    floor_price:=5;
  ELSE
    misses:=gift_luck_misses(p_user);
    luck:=GREATEST(1,5-misses);
    IF luck=1 THEN floor_price:=5; guaranteed:=true; END IF;
  END IF;
  -- Featured matchup: in a day's daily and quest gifts both featured teams
  -- are `weight` times as likely as any other team in the draw.
  IF p_tier IS NULL AND p_kind IN ('daily','quest') AND p_key ~ '^(daily|quest):\d{4}-\d{2}-\d{2}$' THEN
    f:=game_featured(split_part(p_key,':',2)::date);
    IF f.day IS NOT NULL THEN boosted:=ARRAY[f.home_team_id,f.away_team_id]; w:=f.weight; END IF;
  END IF;
  <<draw>>
  LOOP
    WITH pool AS MATERIALIZED (
      SELECT p.team_id AS id,p.sport,p.price,CASE WHEN p.team_id=ANY(boosted) THEN w ELSE 1 END AS weight
      FROM gift_pool_teams() p
      WHERE p.price>=floor_price AND (p_tier IS NULL OR gift_tier(p.price)=p_tier)
    )
    SELECT t.id,
      (SELECT count(*) FROM pool) AS pool_size,
      (SELECT sum(weight) FROM pool) AS pool_weight,
      (SELECT jsonb_agg(DISTINCT sport) FROM pool) AS pool_sports,
      (SELECT jsonb_build_object(
        'legendary',count(*) FILTER (WHERE gift_tier(price)='legendary'),
        'elite',count(*) FILTER (WHERE gift_tier(price)='elite'),
        'epic',count(*) FILTER (WHERE gift_tier(price)='epic'),
        'rare',count(*) FILTER (WHERE gift_tier(price)='rare'),
        'common',count(*) FILTER (WHERE gift_tier(price)='common')) FROM pool) AS pool_tiers,
      (SELECT jsonb_build_object(
        'legendary',COALESCE(sum(weight) FILTER (WHERE gift_tier(price)='legendary'),0),
        'elite',COALESCE(sum(weight) FILTER (WHERE gift_tier(price)='elite'),0),
        'epic',COALESCE(sum(weight) FILTER (WHERE gift_tier(price)='epic'),0),
        'rare',COALESCE(sum(weight) FILTER (WHERE gift_tier(price)='rare'),0),
        'common',COALESCE(sum(weight) FILTER (WHERE gift_tier(price)='common'),0)) FROM pool) AS pool_tier_weights,
      (SELECT COALESCE(jsonb_agg(id),'[]'::jsonb) FROM pool WHERE weight>1) AS pool_boosted
    INTO gift
    FROM teams t JOIN team_prices tp ON tp.team_id=t.id JOIN pool ON pool.id=t.id
    WHERE NOT t.is_locked AND tp.current_price>=floor_price
      AND (p_tier IS NULL OR gift_tier(tp.current_price)=p_tier)
    ORDER BY -ln(1-random())/pool.weight LIMIT 1 FOR SHARE OF t,tp;
    EXIT draw WHEN FOUND OR floor_price=0.5;
    floor_price:=0.5;
  END LOOP;
  IF NOT FOUND THEN RETURN false; END IF;
  extra:=jsonb_build_object('pool',gift.pool_size,'sports',gift.pool_sports,'minPrice',floor_price,
    'tiers',gift.pool_tiers,'luck',luck,'guaranteed',guaranteed AND floor_price=5);
  IF jsonb_array_length(gift.pool_boosted)>0 THEN
    extra:=extra||jsonb_build_object('poolWeight',gift.pool_weight,'tierWeights',gift.pool_tier_weights,
      'featured',(SELECT jsonb_build_object('teamIds',gift.pool_boosted,'weight',w,
        'home',h.team_name,'away',a.team_name,'kickoff',f.kickoff)
        FROM teams h,teams a WHERE h.id=f.home_team_id AND a.id=f.away_team_id));
  END IF;
  RETURN gift_insert(p_user,p_key,p_kind,p_name,p_quantity,gift.id,extra) IS NOT NULL;
END;
$$;
REVOKE ALL ON FUNCTION public.grant_share_opening(UUID,TEXT,TEXT,TEXT,INTEGER,TEXT) FROM PUBLIC,anon,authenticated;

-- Sent shares and friend picks don't count as the player's own gift draws.
CREATE OR REPLACE FUNCTION public.gift_luck_misses(p_user UUID)
RETURNS INTEGER
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
  WITH g AS (
    SELECT kind,
      COALESCE((share->>'price')::numeric,share_value/GREATEST(1,(share->>'quantity')::int)) AS price,
      row_number() OVER (ORDER BY created_at,key) AS n
    FROM game_rewards WHERE user_id=p_user AND share IS NOT NULL AND kind NOT IN ('sent','pick')
  )
  SELECT count(*)::int FROM g
  WHERE n>3 AND kind<>'tradeup'
    AND n>COALESCE((SELECT max(n) FROM g WHERE price>=5 AND kind<>'tradeup'),0)
$$;
CREATE OR REPLACE FUNCTION public.gift_luck(p_user UUID)
RETURNS INTEGER
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
  SELECT CASE WHEN (SELECT count(*) FROM game_rewards WHERE user_id=p_user AND share IS NOT NULL AND kind NOT IN ('sent','pick'))<3 THEN 1
    ELSE GREATEST(1,5-gift_luck_misses(p_user)) END
$$;
