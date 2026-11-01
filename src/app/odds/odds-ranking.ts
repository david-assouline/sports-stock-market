import { TRENDING_MIN_PRICE } from '@sporty/brand'

export interface OddsRow {
  id: string
  name: string
  abbreviation: string
  color: string
  secondaryColor: string | null
  price: number
  probability: number
  /** Championship odds a week ago, or null with no recorded price then. */
  weekAgoProbability: number | null
  /** Out of the championship race (price 0 or retired by the price job). */
  out: boolean
}

/** Teams still in the race, best odds first, then the ones that are out. */
export function rankOdds(rows: OddsRow[]) {
  const inRace = rows
    .filter((r) => !r.out)
    .sort(
      (a, b) => b.probability - a.probability || a.name.localeCompare(b.name)
    )
  const out = rows
    .filter((r) => r.out)
    .sort((a, b) => a.name.localeCompare(b.name))
  return { inRace, out }
}

/** Change in championship odds over the week, in percentage points. */
export function weeklyChange(row: OddsRow): number | null {
  return row.weekAgoProbability === null
    ? null
    : (row.probability - row.weekAgoProbability) * 100
}

/**
 * The week's biggest risers and fallers by championship odds. Like Home
 * movers, a team needs a price of at least 0.50 SC (applied before ranking),
 * and a move under 0.05 points counts as flat.
 */
export function weeklyMovers(rows: OddsRow[], count = 3) {
  const moved = rows
    .filter((r) => !r.out && r.price >= TRENDING_MIN_PRICE)
    .map((row) => ({ row, change: weeklyChange(row) }))
    .filter(
      (m): m is { row: OddsRow; change: number } =>
        m.change !== null && Math.abs(m.change) >= 0.05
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
