-- Hosted investing regression checks; every fixture/change rolls back.
BEGIN;
DO $$
DECLARE
  a UUID:=gen_random_uuid(); b UUID:=gen_random_uuid(); t UUID; loser UUID; future_team UUID;
  sp sport; price NUMERIC; result JSONB; first_page JSONB; second_page JSONB;
  basis NUMERIC; gain NUMERIC; before_balance NUMERIC; payout UUID:=gen_random_uuid();
  cutoff TIMESTAMPTZ:=now()-interval '1 day'; game_result JSONB;
BEGIN
  INSERT INTO auth.users(id,email) VALUES(a,'investing-'||a||'@example.invalid'),(b,'investing-'||b||'@example.invalid');
  SELECT x.id,x.sport,tp.current_price INTO t,sp,price FROM teams x JOIN team_prices tp ON tp.team_id=x.id
    WHERE NOT x.is_locked AND tp.current_price BETWEEN 0.01 AND 100
    AND EXISTS(SELECT 1 FROM sport_settings s WHERE s.sport=x.sport AND s.is_active) LIMIT 1;
  SELECT id INTO loser FROM teams WHERE sport=sp AND id<>t LIMIT 1;
  SELECT id INTO future_team FROM teams WHERE sport=sp AND id NOT IN(t,loser) LIMIT 1;
  IF t IS NULL OR loser IS NULL OR future_team IS NULL THEN RAISE EXCEPTION 'Missing test teams'; END IF;
  PERFORM set_config('request.jwt.claim.sub',a::text,true);
  SET LOCAL ROLE authenticated;
  PERFORM execute_buy(t,3);
  RESET ROLE;
  UPDATE holdings SET total_cost=1,average_cost=0.333333 WHERE user_id=a AND team_id=t;
  SET LOCAL ROLE authenticated;
  result:=execute_sell(t,1);
  RESET ROLE;
  SELECT cost_basis,realized_pnl INTO basis,gain FROM transactions WHERE id=(result->>'transaction_id')::uuid;
  IF basis<>0.33 OR gain<>price-0.33 THEN RAISE EXCEPTION 'Sale basis/gain not persisted'; END IF;
  IF (SELECT total_cost FROM holdings WHERE user_id=a AND team_id=t)<>0.67 THEN RAISE EXCEPTION 'Partial sale lost a basis cent'; END IF;
  UPDATE holdings SET first_purchased_at=now()-interval '2 days' WHERE user_id=a;
  INSERT INTO holdings(user_id,team_id,sport,quantity,average_cost,total_cost,first_purchased_at)
    VALUES(a,loser,sp,4,2,8,now()-interval '2 days'),(a,future_team,sp,1,3,3,now());
  INSERT INTO season_payouts(id,sport,season_year,champion_team_id,payout_per_share,purchased_before)
    VALUES(payout,sp,2099,t,9999999999,cutoff);
  SELECT balance INTO before_balance FROM users WHERE id=a;
  -- Overflow deliberately fails a settlement: no balance/ledger/holding may survive it.
  BEGIN
    SET LOCAL ROLE service_role;
    PERFORM settle_season_player(payout,a,cutoff);
    RAISE EXCEPTION 'Expected overflow did not occur' USING ERRCODE='P0002';
  EXCEPTION WHEN numeric_value_out_of_range THEN NULL;
  END;
  RESET ROLE;
  IF (SELECT balance FROM users WHERE id=a)<>before_balance OR
    (SELECT count(*) FROM holdings WHERE user_id=a)<>3 OR
    EXISTS(SELECT 1 FROM transactions WHERE season_payout_id=payout) THEN RAISE EXCEPTION 'Failed settlement was not atomic'; END IF;
  UPDATE season_payouts SET payout_per_share=100 WHERE id=payout;
  SET LOCAL ROLE service_role;
  PERFORM settle_season_player(payout,a,cutoff);
  PERFORM settle_season_player(payout,a,cutoff);
  RESET ROLE;
  IF (SELECT balance FROM users WHERE id=a)<>before_balance+200 OR
    (SELECT count(*) FROM transactions WHERE season_payout_id=payout)<>2 OR
    (SELECT count(*) FROM holdings WHERE user_id=a)<>1 THEN RAISE EXCEPTION 'Settlement/retry/cutoff accounting failed'; END IF;
  IF (SELECT realized_pnl FROM transactions WHERE season_payout_id=payout AND team_id=loser)<>-8 OR
    (SELECT realized_pnl FROM transactions WHERE season_payout_id=payout AND team_id=t)<>199.33 THEN RAISE EXCEPTION 'Season P&L is incorrect'; END IF;
  UPDATE season_payouts SET status='COMPLETED',completed_at=now() WHERE id=payout;
  INSERT INTO transactions(user_id,type,team_id,quantity,price_per_share,amount,balance_after,status)
    VALUES(a,'SELL',t,1,1,1,1000,'COMPLETED');
  PERFORM set_config('request.jwt.claim.sub',b::text,true);
  SET LOCAL ROLE authenticated;
  result:=get_investing_summary(a);
  IF (result->>'realized_pnl')::numeric<>gain+199.33-8 OR (result->>'unknown_count')::integer<>1 THEN RAISE EXCEPTION 'Cumulative P&L includes wrong events or hides missing basis'; END IF;
  IF jsonb_array_length(get_player_activity(a,'seasons'))<>2 THEN RAISE EXCEPTION 'Public season history missing'; END IF;
  result:=get_player_activity(a,'seasons');
  IF NOT EXISTS(SELECT 1 FROM jsonb_array_elements(result) item WHERE item->>'champion_name' IS NOT NULL) THEN RAISE EXCEPTION 'Champion missing from season result'; END IF;
  RESET ROLE;
  IF has_function_privilege('authenticated','settle_season_player(uuid,uuid,timestamp with time zone)','EXECUTE') OR
    has_function_privilege('anon','get_investing_summary(uuid)','EXECUTE') THEN RAISE EXCEPTION 'RPC privileges too broad'; END IF;
  -- Same-timestamp pages must neither repeat nor skip entries.
  INSERT INTO transactions(user_id,type,amount,balance_after,created_at)
    SELECT b,'DEPOSIT',1,1000,now() FROM generate_series(1,65);
  SET LOCAL ROLE authenticated;
  first_page:=get_player_activity(b,'all',NULL,NULL,30);
  second_page:=get_player_activity(b,'all',(first_page->29->>'created_at')::timestamptz,(first_page->29->>'id')::uuid,30);
  IF jsonb_array_length(first_page)<>30 OR jsonb_array_length(second_page)<>30 OR
    EXISTS(SELECT 1 FROM jsonb_array_elements(first_page) f JOIN jsonb_array_elements(second_page) s ON f->>'id'=s->>'id') THEN RAISE EXCEPTION 'Cursor repeats/skips history'; END IF;
  result:=get_player_activity(b,'all',(second_page->29->>'created_at')::timestamptz,(second_page->29->>'id')::uuid,30);
  IF jsonb_array_length(result)<>5 THEN RAISE EXCEPTION 'Final history page is incomplete'; END IF;
  RESET ROLE;
  -- Isolate a schedule fixture; the real rows are restored by rollback.
  UPDATE games SET completed=true WHERE sport_title=sp::text AND (home_team=(SELECT full_name FROM teams WHERE id=t) OR away_team=(SELECT full_name FROM teams WHERE id=t));
  INSERT INTO games(id,sport_title,commence_time,home_team,away_team)
    SELECT 'investing-game-'||a,sp::text,now()+interval '10 minutes',full_name,'Fixture opponent' FROM teams WHERE id=t;
  SET LOCAL ROLE authenticated;
  game_result:=get_team_game(t);
  IF game_result->>'id'<>'investing-game-'||a THEN RAISE EXCEPTION 'Next-game lookup failed'; END IF;
  RESET ROLE;
END;
$$;
ROLLBACK;
