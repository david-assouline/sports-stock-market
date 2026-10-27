-- One-tap reactions on Market Activity rows (a completed BUY/SELL).
-- Public game data: anyone can read the counts; signed-in players add or
-- remove their own. One row per player, trade and reaction.
CREATE TABLE public.activity_reactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  transaction_id uuid NOT NULL REFERENCES public.transactions(id) ON DELETE CASCADE,
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES public.users(id) ON DELETE CASCADE,
  reaction text NOT NULL CHECK (reaction IN ('fire', 'clap')),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (transaction_id, user_id, reaction)
);

-- The unique index covers reads by transaction; this one covers account deletes.
CREATE INDEX idx_activity_reactions_user ON public.activity_reactions(user_id);

ALTER TABLE public.activity_reactions ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.activity_reactions FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.activity_reactions TO anon, authenticated;
GRANT INSERT (transaction_id, reaction), DELETE ON public.activity_reactions TO authenticated;

CREATE POLICY "Anyone can view reactions"
  ON public.activity_reactions FOR SELECT
  TO anon, authenticated
  USING (true);

-- Only trades that show in Market Activity can be reacted to.
CREATE POLICY "Players react as themselves"
  ON public.activity_reactions FOR INSERT
  TO authenticated
  WITH CHECK (
    user_id = auth.uid()
    AND EXISTS (
      SELECT 1 FROM public.transactions t
      WHERE t.id = transaction_id
        AND t.type IN ('BUY', 'SELL') AND t.status = 'COMPLETED'
    )
  );

CREATE POLICY "Players remove their own reactions"
  ON public.activity_reactions FOR DELETE
  TO authenticated
  USING (user_id = auth.uid());
