// Display smoothing for price charts. Hourly prices can flip between two
// levels when the odds feed alternates between bookmakers (e.g. 3.28 ↔ 3.58
// a dozen times a week), which draws as a zig-zag. A rolling median removes
// the flips, a light exponential average rounds what's left. The last point
// keeps the real current price, so the line ends where the header does.
// Display only: never use these values for trading or payouts.

const WINDOW = 5
const ALPHA = 0.4

export function smoothSeries<T extends { price: number }>(points: T[]): T[] {
  if (points.length < 3) return points
  const half = Math.floor(WINDOW / 2)
  const median = points.map((p, i) => {
    const w = points
      .slice(Math.max(0, i - half), i + half + 1)
      .map((x) => x.price)
      .sort((a, b) => a - b)
    return w[Math.floor(w.length / 2)] ?? p.price
  })
  let e = median[0] ?? points[0]!.price
  const out = points.map((p, i) => {
    e += ALPHA * ((median[i] ?? p.price) - e)
    return { ...p, price: e }
  })
  const last = points[points.length - 1]!
  out[out.length - 1] = { ...out[out.length - 1]!, price: last.price }
  return out
}
