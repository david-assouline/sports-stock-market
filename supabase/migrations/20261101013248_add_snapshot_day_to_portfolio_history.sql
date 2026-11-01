-- One portfolio snapshot per user per UTC day. Without a key, rerunning the
-- snapshot cron added a second row for the day, which skews the Home chart and
-- "yesterday's close". The job now upserts on (user_id, snapshot_day).

-- Keep the latest row of any day that already has more than one.
DELETE FROM public.portfolio_history p
USING public.portfolio_history newer
WHERE newer.user_id = p.user_id
  AND (newer.snapshot_at AT TIME ZONE 'UTC')::date = (p.snapshot_at AT TIME ZONE 'UTC')::date
  AND (newer.snapshot_at, newer.id) > (p.snapshot_at, p.id);

ALTER TABLE public.portfolio_history
  ADD COLUMN snapshot_day date
  GENERATED ALWAYS AS ((snapshot_at AT TIME ZONE 'UTC')::date) STORED;

CREATE UNIQUE INDEX portfolio_history_user_day_key
  ON public.portfolio_history (user_id, snapshot_day);
