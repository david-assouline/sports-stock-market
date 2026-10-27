-- Hosted regression fixtures for the season album: division seed, set
-- completion, below-floor teams, closed sets and once-per-season rewards.
-- Everything rolls back. An exception names the first rule that failed.
--   supabase db query --linked -f scripts/verify-album.sql
BEGIN;
DO $$
DECLARE a UUID:=gen_random_uuid(); b UUID:=gen_random_uuid(); c UUID:=gen_random_uuid();
  d UUID:=gen_random_uuid(); e UUID:=gen_random_uuid();
  season INTEGER; x JSONB; ids JSONB; nfl JSONB; div JSONB; n INTEGER; r game_rewards%ROWTYPE;
  badge TEXT; gifts_before INTEGER;
BEGIN
  -- Privileges: players call get_album/claim_album; helpers stay internal.
  IF NOT has_function_privilege('authenticated','public.get_album()','EXECUTE')
    OR NOT has_function_privilege('authenticated','public.claim_album()','EXECUTE')
    OR has_function_privilege('anon','public.get_album()','EXECUTE')
    OR has_function_privilege('anon','public.claim_album()','EXECUTE')
    OR has_function_privilege('authenticated','public.album_claim(uuid)','EXECUTE')
    OR has_function_privilege('authenticated','public.album_sets(uuid)','EXECUTE')
    OR has_function_privilege('authenticated','public.album_teams(uuid)','EXECUTE')
    OR has_function_privilege('authenticated','public.album_season(public.sport)','EXECUTE') THEN
    RAISE EXCEPTION 'Function privileges are wrong'; END IF;

  -- Seed: every team in exactly one division, and the usual shape per sport.
  IF (SELECT count(*) FROM team_divisions)<>(SELECT count(*) FROM teams)
    OR EXISTS(SELECT 1 FROM teams t WHERE NOT EXISTS(SELECT 1 FROM team_divisions d WHERE d.team_id=t.id))
    OR EXISTS(SELECT 1 FROM team_divisions d JOIN teams t ON t.id=d.team_id WHERE t.sport<>d.sport) THEN
    RAISE EXCEPTION 'Division seed does not cover every team once'; END IF;
  IF (SELECT string_agg(sport::text||':'||divs||'x'||size,',' ORDER BY sport::text) FROM (
      SELECT sport,count(DISTINCT division) divs,min(g.k) size FROM (
        SELECT sport,division,count(*) k FROM team_divisions GROUP BY 1,2) g GROUP BY sport HAVING min(g.k)=max(g.k)) s)
    <>'MLB:6x5,NBA:6x5,NFL:8x4,NHL:4x8' THEN
    RAISE EXCEPTION 'Division shape is off'; END IF;
  IF EXISTS(SELECT 1 FROM team_divisions WHERE division ~ '(NFL|NBA|NHL|MLB)') THEN
    RAISE EXCEPTION 'League name in a division'; END IF;

  -- Season = last completed payout + 1 (2026 with none).
  season:=album_season('NFL');
  IF season<>COALESCE((SELECT max(season_year)+1 FROM season_payouts WHERE sport='NFL' AND status='COMPLETED'),2026) THEN
    RAISE EXCEPTION 'Album season wrong: %',season; END IF;

  -- Fixture prices: every football team buyable and in the race.
  UPDATE team_prices SET current_price=5 WHERE team_id IN (SELECT id FROM teams WHERE sport='NFL');
  UPDATE teams SET is_locked=false,lock_reason=NULL WHERE sport='NFL';
  INSERT INTO auth.users(id,email) VALUES(a,'qa-'||a||'@example.invalid'),(b,'qa-'||b||'@example.invalid'),
    (c,'qa-'||c||'@example.invalid'),(d,'qa-'||d||'@example.invalid'),(e,'qa-'||e||'@example.invalid');
  UPDATE users SET onboarded_at=NOW() WHERE id IN (a,b,c,d,e);

  -- Whole sport: hold every football team. 8 division gifts + 1 sport gift.
  INSERT INTO holdings(user_id,team_id,sport,quantity,average_cost,total_cost)
  SELECT b,t.id,t.sport,1,5,5 FROM teams t WHERE t.sport='NFL';
  PERFORM set_config('request.jwt.claim.sub',b::text,true);
  SET LOCAL ROLE authenticated;
  x:=get_album();
  RESET ROLE;
  IF jsonb_array_length(x->'granted')<>9 THEN RAISE EXCEPTION 'Full sport granted % gifts',x->'granted'; END IF;
  SELECT * INTO r FROM game_rewards WHERE user_id=b AND key='album:NFL:'||season;
  IF r.kind<>'album' OR (r.share->>'quantity')::int<>25 OR r.claimed_at IS NULL OR r.amount<>0
    OR NOT EXISTS(SELECT 1 FROM transactions WHERE id=r.transaction_id AND type='BONUS' AND amount=0) THEN
    RAISE EXCEPTION 'Sport gift wrong: %',row_to_json(r); END IF;
  SELECT * INTO r FROM game_rewards WHERE user_id=b AND key='album:NFL:'||season||':AFC East';
  IF r.kind<>'album' OR (r.share->>'quantity')::int<>3 OR r.claimed_at IS NULL THEN
    RAISE EXCEPTION 'Division gift wrong'; END IF;
  badge:='album-NFL-'||season;
  IF NOT EXISTS(SELECT 1 FROM game_earned_badges WHERE user_id=b AND badge_key=badge)
    OR NOT EXISTS(SELECT 1 FROM game_rewards WHERE user_id=b AND key='badge:'||badge AND amount=0 AND share IS NULL) THEN
    RAISE EXCEPTION 'Season badge missing'; END IF;
  IF (SELECT name FROM game_badges WHERE key=badge)<>'Football album '||(season-1)||'-'||lpad((season%100)::text,2,'0') THEN
    RAISE EXCEPTION 'Season badge name wrong'; END IF;
  nfl:=(SELECT s FROM jsonb_array_elements(x->'sports') s WHERE s->>'sport'='NFL');
  IF NOT (nfl->>'rewarded')::boolean OR (nfl->>'total')::int<>32 OR (nfl->>'held')::int<>32
    OR jsonb_array_length(nfl->'divisions')<>8 OR nfl->'divisions'->0->>'division'<>'AFC East'
    OR jsonb_array_length(nfl->'divisions'->0->'teams')<>4
    OR EXISTS(SELECT 1 FROM jsonb_array_elements(nfl->'divisions') v WHERE NOT (v->>'rewarded')::boolean) THEN
    RAISE EXCEPTION 'Album view wrong: %',nfl; END IF;
  -- Once per set per season: claiming and syncing again pay nothing more.
  SELECT count(*) INTO n FROM game_rewards WHERE user_id=b;
  PERFORM set_config('request.jwt.claim.sub',b::text,true);
  SET LOCAL ROLE authenticated;
  ids:=claim_album();
  PERFORM sync_game_layer('America/Toronto',false);
  x:=get_album();
  RESET ROLE;
  IF ids<>'[]'::jsonb OR x->'granted'<>'[]'::jsonb
    OR (SELECT count(*) FROM game_rewards WHERE user_id=b AND (kind='album' OR key LIKE 'badge:album-%'))<>10 THEN
    RAISE EXCEPTION 'Album paid twice'; END IF;
  -- Gifts sit in the gift box, ready to open.
  IF (SELECT count(*) FROM game_rewards WHERE user_id=b AND kind='album' AND claimed_at IS NOT NULL AND seen_at IS NULL)<>9 THEN
    RAISE EXCEPTION 'Album gifts not in the gift box'; END IF;

  -- A division needs every team at once: 3 of 4 is not enough.
  INSERT INTO holdings(user_id,team_id,sport,quantity,average_cost,total_cost)
  SELECT a,t.id,t.sport,2,5,10 FROM teams t WHERE t.sport='NFL' AND t.team_abbreviation IN ('BUF','MIA','NE');
  PERFORM set_config('request.jwt.claim.sub',a::text,true);
  SET LOCAL ROLE authenticated;
  x:=get_album();
  RESET ROLE;
  div:=(SELECT v FROM jsonb_array_elements(x->'sports') s,jsonb_array_elements(s->'divisions') v
    WHERE s->>'sport'='NFL' AND v->>'division'='AFC East');
  IF EXISTS(SELECT 1 FROM game_rewards WHERE user_id=a AND kind='album')
    OR (div->>'held')::int<3 OR (div->>'total')::int<>4 OR (div->>'complete')::boolean THEN
    RAISE EXCEPTION 'Partial set paid or miscounted: %',div; END IF;
  INSERT INTO holdings(user_id,team_id,sport,quantity,average_cost,total_cost)
  SELECT a,t.id,t.sport,1,5,5 FROM teams t WHERE t.sport='NFL' AND t.team_abbreviation='NYJ'
  ON CONFLICT(user_id,team_id) DO UPDATE SET quantity=holdings.quantity+1;
  PERFORM set_config('request.jwt.claim.sub',a::text,true);
  SET LOCAL ROLE authenticated;
  ids:=claim_album();
  RESET ROLE;
  IF NOT EXISTS(SELECT 1 FROM game_rewards WHERE user_id=a AND key='album:NFL:'||season||':AFC East'
      AND id::text IN (SELECT jsonb_array_elements_text(ids))) THEN
    RAISE EXCEPTION 'Complete division not granted: %',ids; END IF;

  -- Below the buy floor: PIT can't be bought, so AFC North completes without it.
  UPDATE team_prices SET current_price=0.2 WHERE team_id=(SELECT id FROM teams WHERE sport='NFL' AND team_abbreviation='PIT');
  INSERT INTO holdings(user_id,team_id,sport,quantity,average_cost,total_cost)
  SELECT c,t.id,t.sport,1,5,5 FROM teams t WHERE t.sport='NFL' AND t.team_abbreviation IN ('BAL','CIN','CLE');
  PERFORM set_config('request.jwt.claim.sub',c::text,true);
  SET LOCAL ROLE authenticated;
  x:=get_album();
  RESET ROLE;
  div:=(SELECT v FROM jsonb_array_elements(x->'sports') s,jsonb_array_elements(s->'divisions') v
    WHERE s->>'sport'='NFL' AND v->>'division'='AFC North');
  IF NOT EXISTS(SELECT 1 FROM game_rewards WHERE user_id=c AND key='album:NFL:'||season||':AFC North')
    OR (div->>'total')::int<>3
    OR (SELECT (t->>'buyable')::boolean FROM jsonb_array_elements(div->'teams') t WHERE t->>'ticker'='PIT') THEN
    RAISE EXCEPTION 'Below-floor team still counted: %',div; END IF;
  -- Holding the below-floor team instead doesn't make up for a missing one.
  INSERT INTO holdings(user_id,team_id,sport,quantity,average_cost,total_cost)
  SELECT e,t.id,t.sport,1,5,5 FROM teams t WHERE t.sport='NFL' AND t.team_abbreviation IN ('BAL','CIN','PIT');
  PERFORM set_config('request.jwt.claim.sub',e::text,true);
  SET LOCAL ROLE authenticated;
  ids:=claim_album();
  RESET ROLE;
  IF EXISTS(SELECT 1 FROM game_rewards WHERE user_id=e AND key='album:NFL:'||season||':AFC North') THEN
    RAISE EXCEPTION 'Below-floor team stood in for a missing one'; END IF;

  -- Closed: once a team is out of the race the set can't be completed.
  UPDATE teams SET is_locked=true,lock_reason='Out of the championship race.' WHERE sport='NFL' AND team_abbreviation='TEN';
  UPDATE team_prices SET current_price=0 WHERE team_id=(SELECT id FROM teams WHERE sport='NFL' AND team_abbreviation='TEN');
  INSERT INTO holdings(user_id,team_id,sport,quantity,average_cost,total_cost)
  SELECT d,t.id,t.sport,1,5,5 FROM teams t WHERE t.sport='NFL' AND t.team_abbreviation IN ('HOU','IND','JAX','TEN');
  -- A game lock (trading paused) is not an elimination.
  UPDATE teams SET is_locked=true,lock_reason='Trading is paused during the game.' WHERE sport='NFL' AND team_abbreviation='DEN';
  INSERT INTO holdings(user_id,team_id,sport,quantity,average_cost,total_cost)
  SELECT d,t.id,t.sport,1,5,5 FROM teams t WHERE t.sport='NFL' AND t.team_abbreviation IN ('DEN','KC','LV','LAC');
  PERFORM set_config('request.jwt.claim.sub',d::text,true);
  SET LOCAL ROLE authenticated;
  x:=get_album();
  RESET ROLE;
  div:=(SELECT v FROM jsonb_array_elements(x->'sports') s,jsonb_array_elements(s->'divisions') v
    WHERE s->>'sport'='NFL' AND v->>'division'='AFC South');
  IF EXISTS(SELECT 1 FROM game_rewards WHERE user_id=d AND key='album:NFL:'||season||':AFC South')
    OR NOT (div->>'closed')::boolean OR (div->>'complete')::boolean THEN
    RAISE EXCEPTION 'Closed set paid or not closed: %',div; END IF;
  IF NOT EXISTS(SELECT 1 FROM game_rewards WHERE user_id=d AND key='album:NFL:'||season||':AFC West') THEN
    RAISE EXCEPTION 'Game lock closed a set'; END IF;
  -- A set rewarded before it closed stays rewarded.
  PERFORM set_config('request.jwt.claim.sub',b::text,true);
  SET LOCAL ROLE authenticated;
  x:=get_album();
  RESET ROLE;
  div:=(SELECT v FROM jsonb_array_elements(x->'sports') s,jsonb_array_elements(s->'divisions') v
    WHERE s->>'sport'='NFL' AND v->>'division'='AFC South');
  IF NOT (div->>'closed')::boolean OR NOT (div->>'rewarded')::boolean THEN
    RAISE EXCEPTION 'Earlier reward lost on closing: %',div; END IF;

  -- Selling out of a team removes the holding: it is no longer held.
  DELETE FROM holdings WHERE user_id=a
    AND team_id=(SELECT id FROM teams WHERE sport='NFL' AND team_abbreviation='BUF');
  PERFORM set_config('request.jwt.claim.sub',a::text,true);
  SET LOCAL ROLE authenticated;
  x:=get_album();
  RESET ROLE;
  div:=(SELECT v FROM jsonb_array_elements(x->'sports') s,jsonb_array_elements(s->'divisions') v
    WHERE s->>'sport'='NFL' AND v->>'division'='AFC East');
  IF (SELECT (t->>'held')::boolean FROM jsonb_array_elements(div->'teams') t WHERE t->>'ticker'='BUF') THEN
    RAISE EXCEPTION 'Sold team still counted as held'; END IF;

  -- Signed out: no album.
  PERFORM set_config('request.jwt.claim.sub','',true);
  SET LOCAL ROLE authenticated;
  BEGIN
    PERFORM get_album();
    RAISE EXCEPTION 'Signed-out album' USING ERRCODE='P0002';
  EXCEPTION WHEN raise_exception THEN NULL; END;
  RESET ROLE;
  RAISE NOTICE 'verify-album: all checks passed';
END;
$$;
ROLLBACK;
