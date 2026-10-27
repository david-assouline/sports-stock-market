// Shown after "Trading is paused." on team pages. Pricing alone sets and
// clears this lock (see team-pricing.ts), so it must never match a game-lock
// reason, and the game-lock service must never overwrite or expire it.
export const ELIMINATED_LOCK_REASON = 'Out of the championship race.'
