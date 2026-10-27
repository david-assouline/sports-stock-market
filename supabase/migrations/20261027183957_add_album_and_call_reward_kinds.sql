-- Two new share-gift kinds, added together so parallel work can't drop one:
--   album  season album sets (a division or a whole sport)
--   call   "Call it" correct-call streak milestones
ALTER TABLE public.game_rewards DROP CONSTRAINT game_rewards_kind_check;
ALTER TABLE public.game_rewards ADD CONSTRAINT game_rewards_kind_check CHECK (kind IN (
  'daily','challenge','badge','milestone','season','referral','tradeup','quest','guest','pick','sent',
  'album','call'));

ALTER TABLE public.game_rewards DROP CONSTRAINT game_rewards_share_valid;
ALTER TABLE public.game_rewards ADD CONSTRAINT game_rewards_share_valid CHECK (
  (share IS NULL AND share_value IS NULL)
  OR (share IS NOT NULL AND share_value IS NOT NULL
    AND kind IN ('daily','challenge','badge','referral','tradeup','quest','guest','pick','sent','album','call')
    AND amount = 0 AND share_value >= 0.5 AND jsonb_typeof(share) = 'object'
    AND share ?& ARRAY['teamId','ticker','teamName','league','color','secondary','quantity','value']
    AND (share->>'quantity')::int >= 1
    AND (share->>'value')::numeric = share_value));
