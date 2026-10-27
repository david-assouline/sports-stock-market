/**
 * "Call it": one free pick a day on today's featured game. Pure rules and
 * copy, mirrored by the server (get_call / make_call) and unit-tested.
 */

export type CallResult = 'win' | 'loss' | 'void'

/** A correct-call streak pays a gift unlock at each of these. */
export const CALL_MILESTONES = [
  { at: 3, shares: 1 },
  { at: 7, shares: 2 },
  { at: 15, shares: 5 },
] as const

/** An unresolved game is void this long after kickoff. */
export const CALL_VOID_AFTER_MS = 3 * 86_400_000

export interface CallTeam {
  id: string
  /** Short name, e.g. "Brewers". */
  name: string
  fullName: string
  ticker: string
  color: string
  secondary: string | null
  league: string
}

export interface CallGame {
  gameId: string
  kickoff: string
  /** Server-measured seconds until kickoff (0 once it's passed). */
  lockSeconds: number
  locked: boolean
  home: CallTeam
  away: CallTeam
}

export interface SettledCall {
  day: string
  result: CallResult
  pick: string
  home: string
  away: string
  homeScore: number | null
  awayScore: number | null
}

export interface PendingCall {
  day: string
  pick: string
  home: string
  away: string
}

export interface CallState {
  day: string
  featured: CallGame | null
  /** Team id picked for today's game. */
  pick: string | null
  /** An earlier call still waiting on its result. */
  pending: PendingCall | null
  /** The latest settled call from the last few days. */
  last: SettledCall | null
  streak: number
  best: number
  next: { at: number; shares: number } | null
  /** Gift unlocks this request paid (refresh the inbox when > 0). */
  granted: number
}

export interface GameOutcome {
  completed: boolean
  homeScore: number | null
  awayScore: number | null
}

/**
 * Settles one call: a completed game with both scores is a win or a loss by
 * the picked side; a tie, or no result 3 days after kickoff, is void.
 * Null while it's still waiting.
 */
export function settleCall(
  game: GameOutcome | null,
  pickedHome: boolean,
  kickoffMs: number,
  nowMs: number
): CallResult | null {
  if (
    game?.completed &&
    game.homeScore !== null &&
    game.awayScore !== null &&
    Number.isFinite(game.homeScore) &&
    Number.isFinite(game.awayScore)
  ) {
    if (game.homeScore === game.awayScore) return 'void'
    return game.homeScore > game.awayScore === pickedHome ? 'win' : 'loss'
  }
  return nowMs >= kickoffMs + CALL_VOID_AFTER_MS ? 'void' : null
}

export interface CallRow {
  day: string
  result: CallResult | null
}

export interface CallRun {
  /** Day of the run's first call; with the milestone it keys the reward. */
  firstDay: string
  wins: number
}

/**
 * Runs of correct calls in day order. Voids and skipped days don't break a
 * run; only a wrong call does. Calls after one still waiting on its result
 * aren't counted yet, so a late loss can't undo a paid milestone.
 */
export function callRuns(rows: CallRow[]): CallRun[] {
  const sorted = [...rows].sort((a, b) => a.day.localeCompare(b.day))
  const runs: CallRun[] = []
  let current: CallRun | null = null
  for (const row of sorted) {
    if (row.result === null) break
    if (row.result === 'void') continue
    if (row.result === 'loss') {
      current = null
      continue
    }
    if (!current) {
      current = { firstDay: row.day, wins: 0 }
      runs.push(current)
    }
    current.wins += 1
  }
  return runs
}

/**
 * Current streak: wins since the last wrong call. Wins after a call still
 * waiting aren't counted yet, but a wrong call anywhere after the run ends it.
 */
export function callStreak(rows: CallRow[]): number {
  const sorted = [...rows].sort((a, b) => a.day.localeCompare(b.day))
  let streak = 0
  let waiting = false
  for (const row of sorted) {
    if (row.result === null) waiting = true
    else if (row.result === 'loss') streak = 0
    else if (row.result === 'win' && !waiting) streak += 1
  }
  return streak
}

/** Reward keys a set of calls has earned, e.g. "call-streak-3:2026-10-20". */
export function milestoneKeys(rows: CallRow[]): string[] {
  return callRuns(rows).flatMap((run) =>
    CALL_MILESTONES.filter((m) => m.at <= run.wins).map(
      (m) => `call-streak-${m.at}:${run.firstDay}`
    )
  )
}

/** The next milestone above a streak, or null past the last one. */
export function nextMilestone(streak: number) {
  return CALL_MILESTONES.find((m) => m.at > streak) ?? null
}

/** "2 more right for a gift". One short line, or null past 15. */
export function milestoneHint(streak: number): string | null {
  const next = nextMilestone(streak)
  if (!next) return null
  const gift = next.shares === 1 ? 'a gift' : `a ${next.shares}-share gift`
  if (streak === 0) return `Call ${next.at} in a row for ${gift}`
  const left = next.at - streak
  return `${left} more right for ${gift}`
}

/** "🔥 3 in a row", from two in a row up. */
export function streakLine(streak: number): string | null {
  return streak >= 2 ? `🔥 ${streak} in a row` : null
}

/** "Brewers vs Rays" (away first, like the featured line). */
export function matchupLine(game: Pick<CallGame, 'home' | 'away'>): string {
  return `${game.away.name} vs ${game.home.name}`
}

/** "You picked the Brewers · locks at 8:08 PM". */
export function pickLine(
  pickName: string,
  locked: boolean,
  lockTime: string
): string {
  return locked
    ? `You picked the ${pickName} · locked in`
    : `You picked the ${pickName} · locks at ${lockTime}`
}

/** An earlier call still waiting on its game. */
export function pendingLine(call: PendingCall): string {
  return `Waiting on your ${call.pick} call`
}

/** The settled call in one line. */
export function resultLine(call: SettledCall): string {
  if (call.result === 'void')
    return call.homeScore !== null && call.homeScore === call.awayScore
      ? `${call.away} and ${call.home} tied. Streak safe.`
      : `No result for ${call.away} vs ${call.home}. Streak safe.`
  const homeWon = (call.homeScore ?? 0) > (call.awayScore ?? 0)
  const winner = homeWon ? call.home : call.away
  const hi = Math.max(call.homeScore ?? 0, call.awayScore ?? 0)
  const lo = Math.min(call.homeScore ?? 0, call.awayScore ?? 0)
  const score = call.homeScore === null ? '' : ` ${hi}–${lo}`
  return call.result === 'win'
    ? `${winner} won${score}. You called it.`
    : `${winner} won${score}. Streak reset.`
}

/** Normalises the RPC payload (numbers can arrive as strings). */
export function toCallState(raw: unknown): CallState {
  const r = (raw ?? {}) as Record<string, unknown>
  const num = (v: unknown) => Number(v ?? 0)
  const scoreOf = (v: unknown) =>
    v === null || v === undefined ? null : Number(v)
  const team = (t: unknown): CallTeam => {
    const o = (t ?? {}) as Record<string, unknown>
    return {
      id: String(o.id ?? ''),
      name: String(o.name ?? ''),
      fullName: String(o.fullName ?? o.name ?? ''),
      ticker: String(o.ticker ?? ''),
      color: String(o.color ?? '#888888'),
      secondary: o.secondary ? String(o.secondary) : null,
      league: String(o.league ?? ''),
    }
  }
  const f = r.featured as Record<string, unknown> | null | undefined
  const last = r.last as Record<string, unknown> | null | undefined
  const pending = r.pending as Record<string, unknown> | null | undefined
  const next = r.next as Record<string, unknown> | null | undefined
  return {
    day: String(r.day ?? ''),
    featured: f
      ? {
          gameId: String(f.gameId ?? ''),
          kickoff: String(f.kickoff ?? ''),
          lockSeconds: num(f.lockSeconds),
          locked: !!f.locked,
          home: team(f.home),
          away: team(f.away),
        }
      : null,
    pick: r.pick ? String(r.pick) : null,
    pending: pending
      ? {
          day: String(pending.day ?? ''),
          pick: String(pending.pick ?? ''),
          home: String(pending.home ?? ''),
          away: String(pending.away ?? ''),
        }
      : null,
    last: last
      ? {
          day: String(last.day ?? ''),
          result: last.result as CallResult,
          pick: String(last.pick ?? ''),
          home: String(last.home ?? ''),
          away: String(last.away ?? ''),
          homeScore: scoreOf(last.homeScore),
          awayScore: scoreOf(last.awayScore),
        }
      : null,
    streak: num(r.streak),
    best: num(r.best),
    next: next ? { at: num(next.at), shares: num(next.shares) } : null,
    granted: num(r.granted),
  }
}
