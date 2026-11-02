/** A chart period: `days` is null for everything we have. */
export interface ChartRange {
  label: string
  /** What a screen reader says for the chip. */
  spoken: string
  days: number | null
}

export const CHART_RANGES: readonly ChartRange[] = [
  { label: '1W', spoken: '1 week', days: 7 },
  { label: '1M', spoken: '1 month', days: 30 },
  { label: '3M', spoken: '3 months', days: 90 },
  { label: 'All', spoken: 'All time', days: null },
]

export interface SeriesPoint {
  /** Epoch milliseconds. */
  t: number
  price: number
}

/**
 * End the line at today's value so a quiet stretch still draws, and give a
 * series with no rows at all a flat line instead of an empty chart.
 */
export function withCurrentValue(
  rows: SeriesPoint[] | undefined,
  price: number,
  days: number,
  now = Date.now()
): SeriesPoint[] | null {
  if (!rows) return null
  const last = rows[rows.length - 1]
  if (rows.length === 0)
    return [
      { t: now - days * 86_400_000, price },
      { t: now, price },
    ]
  return last && last.price === price && now - last.t < 3_600_000
    ? rows.length > 1
      ? rows
      : [{ t: now - days * 86_400_000, price }, ...rows]
    : [...rows, { t: now, price }]
}
