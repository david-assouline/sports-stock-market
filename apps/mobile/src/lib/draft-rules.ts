/**
 * Daily Draft rules shared by the screen and its tests. No React Native
 * imports. The server (start_draft / pick_draft / get_draft) owns the draw
 * and the score; these only read what it returns.
 */

export type DraftBand = 'favorite' | 'middle' | 'longshot'

export interface DraftTeam {
  teamId: string
  ticker: string
  name: string
  fullName: string
  /** League code; show it as a sport name or emoji, never as is. */
  sport: string
  color: string
  secondary: string | null
  /** Current price in Sporty Coins. */
  price: number
  band?: DraftBand
}

export interface DraftSpin {
  sport: string
  teams: DraftTeam[]
}

export interface DraftState {
  id: string
  /** New York date, YYYY-MM-DD. */
  day: string
  submitted: boolean
  picks: string[]
  spins: DraftSpin[]
  previousId: string | null
}

export interface DraftPick extends DraftTeam {
  pickPrice: number
  pickedAt: string
  /** Price 24 hours after the pick, once final. */
  endPrice: number | null
}

export type DraftResult =
  | { id: string; day: string; status: 'open' }
  | {
      id: string
      day: string
      status: 'live' | 'final'
      submittedAt: string
      settlesAt: string
      /** Equal-weight return in percent (3.25 = +3.25%). */
      returnPct: number
      /** Share of the day's other drafts this one beats, 0-100. */
      percentile: number | null
      players: number
      picks: DraftPick[]
    }

export const DRAFT_SPINS = 5

export const BAND_LABEL: Record<DraftBand, string> = {
  favorite: 'Favorite',
  middle: 'Middle',
  longshot: 'Long shot',
}

/** Index of the spin to pick next, or null once all five are picked. */
export function nextSpinIndex(state: Pick<DraftState, 'picks' | 'spins'>) {
  const i = state.picks.length
  return i < Math.min(DRAFT_SPINS, state.spins.length) ? i : null
}

/** One pick's return in percent: final price if settled, else current. */
export function pickReturnPct(pick: {
  pickPrice: number
  price: number
  endPrice?: number | null
}): number {
  if (!(pick.pickPrice > 0)) return 0
  const end = pick.endPrice ?? pick.price
  return (end / pick.pickPrice - 1) * 100
}

/** Equal-weight return in percent, the same math as the server's score. */
export function draftReturnPct(
  picks: { pickPrice: number; price: number; endPrice?: number | null }[]
): number {
  const valid = picks.filter((p) => p.pickPrice > 0)
  if (valid.length === 0) return 0
  return valid.reduce((sum, p) => sum + pickReturnPct(p), 0) / valid.length
}

/** "Better than 72% of the day's drafts", worded for live or final. */
export function percentileLine(
  result: Pick<
    Extract<DraftResult, { status: 'live' | 'final' }>,
    'status' | 'percentile' | 'players'
  >
): string {
  if (result.percentile == null || result.players < 2)
    return result.status === 'final'
      ? 'The only finished draft that day'
      : 'First finished draft of the day'
  const pct = Math.max(0, Math.min(100, Math.round(result.percentile)))
  return result.status === 'final'
    ? `Better than ${pct}% of the day's drafts`
    : `Ahead of ${pct}% of the day's drafts so far`
}

/** "Final in 5h 20m" until the 24 hours are up. */
export function settleLabel(settlesAt: string, now = Date.now()): string {
  const left = Date.parse(settlesAt) - now
  if (!Number.isFinite(left) || left <= 0) return 'Final soon'
  const minutes = Math.ceil(left / 60_000)
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  if (h === 0) return `Final in ${m}m`
  return m === 0 ? `Final in ${h}h` : `Final in ${h}h ${m}m`
}

export function draftUrl(id: string): string {
  return `https://sportystocks.com/draft/${encodeURIComponent(id)}`
}

function signedPct(pct: number): string {
  const rounded = Math.round(pct * 10) / 10
  if (rounded === 0) return '0.0%'
  return `${rounded > 0 ? '+' : '−'}${Math.abs(rounded).toFixed(1)}%`
}

/** Share sheet text: the return, then the link to the result page. */
export function draftShareMessage(
  result: { id: string; returnPct: number; status: 'live' | 'final' },
  url = draftUrl(result.id)
): string {
  const lead =
    result.status === 'final'
      ? `My Daily Draft finished ${signedPct(result.returnPct)}.`
      : `My Daily Draft is ${signedPct(result.returnPct)} so far.`
  return `${lead} Think you can beat it? ${url}`
}

/** Teams to flash during a spin's shuffle: the whole draft, this spin last. */
export function shuffleFrames(
  spins: DraftSpin[],
  index: number,
  frames: number,
  random: () => number = Math.random
): DraftTeam[][] {
  const all = spins.flatMap((s) => s.teams)
  const target = spins[index]?.teams ?? []
  if (all.length === 0 || target.length === 0) return []
  const out: DraftTeam[][] = []
  for (let f = 0; f < frames - 1; f++)
    out.push(target.map((t) => all[Math.floor(random() * all.length)] ?? t))
  out.push(target)
  return out
}

/** The draft day for a moment: its date in New York, YYYY-MM-DD. */
export function draftDay(at: Date = new Date()): string {
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: 'America/New_York',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(at)
    const get = (type: string) => parts.find((p) => p.type === type)?.value
    const y = get('year')
    const m = get('month')
    const d = get('day')
    if (y && m && d) return `${y}-${m}-${d}`
  } catch {
    /* No time zone data: fall back to a fixed Eastern offset below. */
  }
  return new Date(at.getTime() - 5 * 3_600_000).toISOString().slice(0, 10)
}
