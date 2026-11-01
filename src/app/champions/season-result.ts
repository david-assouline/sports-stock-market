import type { Sport } from '@/lib/supabase/types'

export interface PricePoint {
  day: string
  price: number
}

/**
 * Seasons that cross New Year are named by both years ("2025–26"); baseball's
 * isn't. `year` is the payout's season_year, the year the title was decided.
 */
export function seasonLabel(sport: Sport, year: number): string {
  return sport === 'MLB' ? String(year) : `${year - 1}–${String(year).slice(2)}`
}

/** The cheapest day before the season's peak, the start of the climb. */
export function seasonLow(points: PricePoint[]): PricePoint | null {
  if (points.length === 0) return null
  let peakIndex = 0
  points.forEach((p, i) => {
    if (p.price >= (points[peakIndex]?.price ?? 0)) peakIndex = i
  })
  return points
    .slice(0, peakIndex + 1)
    .reduce<PricePoint | null>(
      (low, p) => (p.price > 0 && (!low || p.price < low.price) ? p : low),
      null
    )
}

/** How many times over a share paid back when bought at `price`: 40.7 → "40×". */
export function payoutMultiple(price: number, payout: number): number | null {
  return price > 0 ? payout / price : null
}
