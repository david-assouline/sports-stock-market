/**
 * Season album: per sport, one set per division plus the whole sport. The
 * server (`get_album`) decides completion and grants rewards; these pure
 * helpers parse its answer and word it. Unit-tested in scripts/album.test.ts.
 */
import { MIN_BUY_PRICE } from '@sporty/brand'

export const ALBUM_SPORTS = ['NFL', 'NBA', 'NHL', 'MLB'] as const
export type AlbumSportKey = (typeof ALBUM_SPORTS)[number]

export interface AlbumTeam {
  id: string
  ticker: string
  name: string
  color: string
  secondary: string | null
  /** Held right now (quantity > 0). */
  held: boolean
  /** In the race and at or above the buy floor; only these count. */
  buyable: boolean
  /** Out of the championship race: closes its sets for the season. */
  eliminated: boolean
}

interface AlbumSetFields {
  /** Teams that count (buyable). */
  total: number
  /** Counting teams held right now. */
  held: number
  closed: boolean
  complete: boolean
  rewarded: boolean
  /** Shares in the set's gift. */
  shares: number
}

export interface AlbumDivision extends AlbumSetFields {
  division: string
  teams: AlbumTeam[]
}

export interface AlbumSport extends AlbumSetFields {
  sport: AlbumSportKey
  season: number
  divisions: AlbumDivision[]
}

export interface Album {
  /** Gifts this load granted (reward ids), to reveal right away. */
  granted: string[]
  sports: AlbumSport[]
}

export type TeamTileState = 'held' | 'missing' | 'unavailable'
export type SetStatus = 'rewarded' | 'complete' | 'closed' | 'empty' | 'open'

const num = (v: unknown) => {
  const n = Number(v)
  return Number.isFinite(n) ? n : 0
}
const bool = (v: unknown) => v === true
const str = (v: unknown) => (typeof v === 'string' ? v : '')
const rec = (v: unknown) =>
  v && typeof v === 'object' ? (v as Record<string, unknown>) : {}
const list = (v: unknown) => (Array.isArray(v) ? (v as unknown[]) : [])

function setFields(r: Record<string, unknown>): AlbumSetFields {
  return {
    total: num(r.total),
    held: num(r.held),
    closed: bool(r.closed),
    complete: bool(r.complete),
    rewarded: bool(r.rewarded),
    shares: num(r.shares),
  }
}

/** Normalises the `get_album` answer; unknown sports are dropped. */
export function parseAlbum(raw: unknown): Album {
  const r = rec(raw)
  return {
    granted: list(r.granted).filter(
      (id): id is string => typeof id === 'string'
    ),
    sports: list(r.sports).flatMap((s) => {
      const sr = rec(s)
      const sport = str(sr.sport)
      if (!(ALBUM_SPORTS as readonly string[]).includes(sport)) return []
      return [
        {
          ...setFields(sr),
          sport: sport as AlbumSportKey,
          season: num(sr.season),
          divisions: list(sr.divisions).map((d) => {
            const dr = rec(d)
            return {
              ...setFields(dr),
              division: str(dr.division),
              teams: list(dr.teams).map((t) => {
                const tr = rec(t)
                return {
                  id: str(tr.id),
                  ticker: str(tr.ticker),
                  name: str(tr.name),
                  color: str(tr.color) || '#5D6270',
                  secondary:
                    typeof tr.secondary === 'string' ? tr.secondary : null,
                  held: bool(tr.held),
                  buyable: bool(tr.buyable),
                  eliminated: bool(tr.eliminated),
                }
              }),
            }
          }),
        },
      ]
    }),
  }
}

/** Mirrors the server: a team counts while in the race and buyable. */
export function teamCounts(price: number, eliminated: boolean): boolean {
  return !eliminated && price >= MIN_BUY_PRICE
}

/**
 * Mirrors the server rule: complete when every counting team is held at
 * once, at least one team counts, and no team in the set is eliminated.
 */
export function isSetComplete(
  teams: Pick<AlbumTeam, 'held' | 'buyable' | 'eliminated'>[]
): boolean {
  const counting = teams.filter((t) => t.buyable)
  return (
    counting.length > 0 &&
    counting.every((t) => t.held) &&
    !teams.some((t) => t.eliminated)
  )
}

/** Crest look: held in full color, missing as an outline, can't buy dimmed. */
export function teamTileState(
  t: Pick<AlbumTeam, 'held' | 'buyable'>
): TeamTileState {
  if (!t.buyable) return 'unavailable'
  return t.held ? 'held' : 'missing'
}

export function setStatus(
  s: Pick<AlbumSetFields, 'rewarded' | 'complete' | 'closed' | 'total'>
): SetStatus {
  if (s.rewarded) return 'rewarded'
  if (s.complete) return 'complete'
  if (s.closed) return 'closed'
  if (s.total === 0) return 'empty'
  return 'open'
}

/** "6/8". */
export function progressLabel(s: Pick<AlbumSetFields, 'held' | 'total'>) {
  return `${Math.min(s.held, s.total)}/${s.total}`
}

/** "3 shares", "1 share". */
export function rewardLabel(shares: number) {
  return shares === 1 ? '1 share' : `${shares} shares`
}

/** One short line under a set. */
export function setLine(
  s: Pick<AlbumSetFields, 'rewarded' | 'complete' | 'closed' | 'total' | 'held'>
): string {
  switch (setStatus(s)) {
    case 'rewarded':
      return 'Complete. Your gift is in the gift box.'
    case 'complete':
      return 'Complete. Your gift is on its way.'
    case 'closed':
      return 'Closed for this season'
    case 'empty':
      return 'No team here can be bought right now.'
    default: {
      const left = Math.max(0, s.total - s.held)
      return left === 1 ? '1 team to go' : `${left} teams to go`
    }
  }
}

/** How players say the season: "2026-27", or "2026" for baseball. */
export function seasonLabel(sport: string, season: number): string {
  if (sport === 'MLB') return String(season)
  return `${season - 1}-${String(season % 100).padStart(2, '0')}`
}
