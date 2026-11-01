-- Switch to a 5% house edge. Prices were odds × 100 × 0.95, so a whole sport
-- cost about 95 for a 100 payout and players kept the edge. From 2026-11-01 the
-- price job divides instead (odds × 100 ÷ 0.95, about 105 a sport). This moves
-- the stored prices in the same step so nothing reads a fake jump:
-- - team_prices: recomputed exactly from the stored odds.
-- - team_price_history: scaled by the same factor (1 ÷ 0.95²), so 24-hour
--   changes, movers, charts, game-result pushes and Daily Draft returns stay
--   continuous. About 4% of old rows predate the current formula, so they are
--   scaled rather than recomputed.
-- - drafts still running: their pick prices scale too, for the same reason.
-- Ledger rows (transactions, gift sends, trade-ups, invite gifts) keep what was
-- actually paid. Holders' gain against cost basis (about 10.8%) is real.
UPDATE public.team_prices
SET current_price = round(championship_win_probability * 100 / 0.95, 2)
WHERE current_price > 0;

UPDATE public.team_price_history
SET price = round(price / 0.9025, 4)
WHERE price > 0;

UPDATE public.drafts
SET pick_prices = ARRAY(
  SELECT round(x / 0.9025, 4) FROM unnest(pick_prices) WITH ORDINALITY AS u(x, n) ORDER BY n
)
WHERE settled_at IS NULL AND cardinality(pick_prices) > 0;
