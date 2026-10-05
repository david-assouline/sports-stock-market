// Pure math for the holdings ring: which slices to draw, their whole-number
// percentages, and where their labels sit without overlapping.

export interface BreakdownInput {
  teamId: string
  ticker: string
  league?: string
  color: string
  secondary?: string | null
  teamName: string
  value: number
}

export interface BreakdownSlice {
  /** Team id, or 'other' for the folded tail. */
  key: string
  team: BreakdownInput | null
  value: number
  /** Whole percent; all slices add up to 100. */
  pct: number
  /** Degrees clockwise from 12 o'clock. */
  start: number
  end: number
}

/** Named slices before the rest fold into "Other". */
const MAX_NAMED = 6
/** Teams under this share fold into "Other" (when there are at least two). */
const MIN_SHARE = 0.03

export function buildBreakdown(holdings: BreakdownInput[]): BreakdownSlice[] {
  const held = holdings
    .filter((h) => h.value > 0)
    .sort((a, b) => b.value - a.value)
  const total = held.reduce((sum, h) => sum + h.value, 0)
  if (total <= 0) return []

  let named = held.slice(0, MAX_NAMED)
  let rest = held.slice(MAX_NAMED)
  const small = named.filter((h) => h.value / total < MIN_SHARE)
  if (rest.length + small.length >= 2) {
    named = named.filter((h) => h.value / total >= MIN_SHARE)
    rest = [...small, ...rest]
  } else {
    named = held
    rest = []
  }

  const parts = [
    ...named.map((h) => ({ key: h.teamId, team: h, value: h.value })),
    ...(rest.length
      ? [
          {
            key: 'other',
            team: null,
            value: rest.reduce((sum, h) => sum + h.value, 0),
          },
        ]
      : []),
  ]

  const pcts = wholePercents(parts.map((p) => p.value / total))
  let angle = 0
  return parts.map((p, i) => {
    const start = angle
    angle += (p.value / total) * 360
    return { ...p, pct: pcts[i] ?? 0, start, end: angle }
  })
}

/** Largest-remainder rounding so the labels always add up to 100%. */
function wholePercents(shares: number[]): number[] {
  const raw = shares.map((s) => s * 100)
  const out = raw.map(Math.floor)
  let left = 100 - out.reduce((a, b) => a + b, 0)
  const order = raw
    .map((r, i) => ({ i, rem: r - Math.floor(r) }))
    .sort((a, b) => b.rem - a.rem)
  for (const { i } of order) {
    if (left <= 0) break
    out[i] = (out[i] ?? 0) + 1
    left--
  }
  return out
}

export interface LabelSpot {
  key: string
  /** Point on the ring edge the label hangs from. */
  x: number
  y: number
  /** Which side of that point the label extends to. */
  side: 'left' | 'right'
}

/**
 * Labels hang just outside the ring at each slice's middle, then each side
 * is spread vertically so neighbours never overlap (classic pie-label layout)
 * and slid sideways again so a moved label never sits on the ring.
 */
export function placeLabels(
  slices: BreakdownSlice[],
  {
    cx,
    cy,
    radius,
    labelHeight,
    height,
  }: {
    cx: number
    cy: number
    /** Outer edge of the ring. */
    radius: number
    labelHeight: number
    height: number
  }
): LabelSpot[] {
  const half = labelHeight / 2
  const clear = radius + 6
  const spots = slices.map((s) => {
    const mid = (((s.start + s.end) / 2) * Math.PI) / 180
    // Labels near 12 and 6 o'clock are centred vertically on their anchor,
    // so they need extra room to clear the ring.
    const r = clear + half * Math.abs(Math.cos(mid))
    return {
      key: s.key,
      x: cx + r * Math.sin(mid),
      y: cy - r * Math.cos(mid),
      side: Math.sin(mid) >= -1e-9 ? ('right' as const) : ('left' as const),
    }
  })

  const step = labelHeight + 4
  for (const side of ['left', 'right'] as const) {
    const group = spots.filter((s) => s.side === side).sort((a, b) => a.y - b.y)
    // Push down past the one above, then pull back up from the bottom edge.
    for (let i = 0; i < group.length; i++) {
      const s = group[i]!
      const above = group[i - 1]
      s.y = Math.max(s.y, half, above ? above.y + step : -Infinity)
    }
    for (let i = group.length - 1; i >= 0; i--) {
      const s = group[i]!
      const below = group[i + 1]
      s.y = Math.min(s.y, height - half, below ? below.y - step : Infinity)
    }
    const dir = side === 'right' ? 1 : -1
    for (const s of group) {
      // Nearest the label's vertical span gets to the centre line.
      const dy = Math.max(0, Math.abs(s.y - cy) - half)
      const minDx = dy < clear ? Math.sqrt(clear * clear - dy * dy) : 0
      s.x = cx + dir * Math.max(dir * (s.x - cx), minDx)
    }
  }
  return spots
}
