import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { z } from 'zod'

/**
 * Daily Draft for the website. Same database functions as the app
 * (start_draft / pick_draft / get_draft); the rules mirror
 * apps/mobile/src/lib/draft-rules.ts, which the website can't import.
 */

export type DraftBand = 'favorite' | 'middle' | 'longshot'

export interface DraftTeam {
  teamId: string
  ticker: string
  name: string
  fullName: string
  /** League code; show it as a sport name or emoji only. */
  sport: string
  color: string
  secondary: string | null
  price: number
  band?: DraftBand
}

export interface DraftState {
  id: string
  day: string
  submitted: boolean
  picks: string[]
  spins: { sport: string; teams: DraftTeam[] }[]
  previousId: string | null
}

export interface DraftPick extends DraftTeam {
  pickPrice: number
  pickedAt: string
  endPrice: number | null
}

export interface FinishedDraft {
  id: string
  day: string
  status: 'live' | 'final'
  submittedAt: string
  settlesAt: string
  returnPct: number
  percentile: number | null
  players: number
  picks: DraftPick[]
}

export type DraftResult =
  { id: string; day: string; status: 'open' } | FinishedDraft

export const DRAFT_SPINS = 5

export const BAND_LABEL: Record<DraftBand, string> = {
  favorite: 'Favorite',
  middle: 'Middle',
  longshot: 'Long shot',
}

export const draftIdSchema = z.uuid()

let client: SupabaseClient | undefined

/**
 * Anonymous client: the draft is played without an account on the web. One
 * per page (or server instance); it holds no session.
 */
export function draftClient() {
  client ??= createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    { auth: { persistSession: false, autoRefreshToken: false } }
  )
  return client
}

/** A finished draft by id, or null (missing, unfinished or unavailable). */
export async function fetchFinishedDraft(
  id: string
): Promise<FinishedDraft | null> {
  if (!draftIdSchema.safeParse(id).success) return null
  const { data, error } = await draftClient().rpc('get_draft', { p_id: id })
  if (error) {
    console.error('[DRAFT] Result unavailable:', error.code)
    return null
  }
  const result = data as DraftResult | null
  return result && result.status !== 'open' ? result : null
}

export function pickReturnPct(pick: {
  pickPrice: number
  price: number
  endPrice?: number | null
}): number {
  if (!(pick.pickPrice > 0)) return 0
  return ((pick.endPrice ?? pick.price) / pick.pickPrice - 1) * 100
}

export function percentileLine(
  result: Pick<FinishedDraft, 'status' | 'percentile' | 'players'>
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

export function signedPct(pct: number, digits = 1): string {
  const factor = 10 ** digits
  const rounded = Math.round(pct * factor) / factor
  if (rounded === 0) return `${(0).toFixed(digits)}%`
  return `${rounded > 0 ? '+' : '−'}${Math.abs(rounded).toFixed(digits)}%`
}

export function draftShareMessage(
  result: Pick<FinishedDraft, 'id' | 'returnPct' | 'status'>
): string {
  const lead =
    result.status === 'final'
      ? `My Daily Draft finished ${signedPct(result.returnPct)}.`
      : `My Daily Draft is ${signedPct(result.returnPct)} so far.`
  return `${lead} Think you can beat it?`
}

/** "Oct 27" for a YYYY-MM-DD draft day. */
export function dayLabel(day: string): string {
  const date = new Date(`${day}T12:00:00Z`)
  if (Number.isNaN(date.getTime())) return day
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  })
}
