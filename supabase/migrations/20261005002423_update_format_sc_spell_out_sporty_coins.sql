-- Server-written text (reward celebrations, transaction descriptions, invite
-- bonuses) no longer abbreviates amounts as "SC". The brand writes amounts
-- with the coin glyph, which plain text can't show, so spell it out:
-- "Your portfolio reached 1,295.21 Sporty Coins."
-- Every caller goes through format_sc, so redefining it fixes new text; the
-- updates below fix text already stored.
CREATE OR REPLACE FUNCTION public.format_sc(amount NUMERIC)
RETURNS TEXT
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT to_char(amount, 'FM999,999,999,990.00') || ' Sporty Coins'
$$;

UPDATE public.game_rewards
SET detail = regexp_replace(detail, '([0-9]) SC\M', '\1 Sporty Coins', 'g')
WHERE detail ~ '[0-9] SC\M';

UPDATE public.transactions
SET description = regexp_replace(description, '([0-9]) SC\M', '\1 Sporty Coins', 'g')
WHERE description ~ '[0-9] SC\M';
