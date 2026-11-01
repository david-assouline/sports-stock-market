import { TRENDING_MIN_PRICE } from '@sporty/brand'
import type { GameScore } from '@/lib/supabase/types'

export interface MoverRow {
  id: string
  name: string
  abbreviation: string
  color: string
  secondaryColor: string | null
  sportSlug: string
  sportLabel: string
  price: number
  /** Share price a day ago, or null with no recorded price then. */
  dayAgoPrice: number | null
}

export interface RecentGame {
  homeTeam: string
  awayTeam: string
  scores: GameScore[] | null
  commenceTime: string
}

/** Share price change over the day, in percent. */
export function dailyChange(row: MoverRow): number | null {
  return row.dayAgoPrice === null || row.dayAgoPrice <= 0
    ? null
    : (row.price / row.dayAgoPrice - 1) * 100
}

/**
 * The day's biggest risers and fallers by share price. Like Home movers, a team
 * needs a price of at least 0.50 SC (applied before ranking), and a move under
 * 0.1% counts as flat.
 */
export function dailyMovers(rows: MoverRow[], count = 5) {
  const moved = rows
    .filter((r) => r.price >= TRENDING_MIN_PRICE)
    .map((row) => ({ row, change: dailyChange(row) }))
    .filter(
      (m): m is { row: MoverRow; change: number } =>
        m.change !== null && Math.abs(m.change) >= 0.1
    )
  return {
    risers: moved
      .filter((m) => m.change > 0)
      .sort((a, b) => b.change - a.change)
      .slice(0, count),
    fallers: moved
      .filter((m) => m.change < 0)
      .sort((a, b) => a.change - b.change)
      .slice(0, count),
  }
}

/**
 * "Beat the Calgary Flames 5–2" from the team's latest finished game, or null
 * when it has none with numeric scores. Games are matched by full team name,
 * as the score sync stores them.
 */
export function gameLine(teamName: string, games: RecentGame[]): string | null {
  const game = games
    .filter((g) => g.homeTeam === teamName || g.awayTeam === teamName)
    .sort((a, b) => b.commenceTime.localeCompare(a.commenceTime))[0]
  if (!game) return null
  const opponent = game.homeTeam === teamName ? game.awayTeam : game.homeTeam
  const own = Number(game.scores?.find((s) => s.name === teamName)?.score)
  const theirs = Number(game.scores?.find((s) => s.name === opponent)?.score)
  if (!Number.isFinite(own) || !Number.isFinite(theirs) || !game.scores)
    return null
  if (own > theirs) return `Beat the ${opponent} ${own}–${theirs}`
  if (own < theirs) return `Lost to the ${opponent} ${theirs}–${own}`
  return `Tied the ${opponent} ${own}–${theirs}`
}
