import { TRENDING_MIN_PRICE } from '@sporty/brand'

/** Daily change in percent against the previous price, or null without one. */
export function dailyChangePct(team: {
  price: number
  prev_price: number | null
}): number | null {
  if (team.prev_price === null || !(team.prev_price > 0)) return null
  return ((team.price - team.prev_price) / team.prev_price) * 100
}

/** Rank eligible teams by the size of their daily move, gains and drops together. */
export function topMovers<
  T extends { id: string; price: number; prev_price: number | null },
>(teams: readonly T[], limit = 4): T[] {
  return teams
    .flatMap((team) => {
      const change = dailyChangePct(team)
      return Number.isFinite(team.price) &&
        team.price >= TRENDING_MIN_PRICE &&
        change !== null &&
        Number.isFinite(change)
        ? [{ team, move: Math.abs(change) }]
        : []
    })
    .sort((a, b) => b.move - a.move || a.team.id.localeCompare(b.team.id))
    .slice(0, Math.max(0, limit))
    .map(({ team }) => team)
}
