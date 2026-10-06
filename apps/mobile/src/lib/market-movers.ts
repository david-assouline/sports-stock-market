/** Trending requires at least 0.50 Sporty Coins, in either direction. */
export const TRENDING_MIN_PRICE = 0.5

/** Rank eligible daily increases or decreases; exclude flat/invalid values. */
export function topDailyMovers<
  T extends { id: string; price: number; changePct: number },
>(teams: readonly T[], limit = 3, direction: 'up' | 'down' = 'up'): T[] {
  return teams
    .filter(
      (t) =>
        Number.isFinite(t.price) &&
        t.price >= TRENDING_MIN_PRICE &&
        Number.isFinite(t.changePct) &&
        (direction === 'up' ? t.changePct > 0 : t.changePct < 0)
    )
    .sort(
      (a, b) =>
        (direction === 'up'
          ? b.changePct - a.changePct
          : a.changePct - b.changePct) || a.id.localeCompare(b.id)
    )
    .slice(0, Math.max(0, limit))
}
