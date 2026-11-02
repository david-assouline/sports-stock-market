export interface DuelRecord {
  wins: number
  losses: number
  ties: number
}

/** "4–2", or "4–2–1" with ties; null before any finished head-to-head. */
export function recordLabel(r: DuelRecord) {
  if (r.wins + r.losses + r.ties === 0) return null
  return r.ties > 0
    ? `${r.wins}–${r.losses}–${r.ties}`
    : `${r.wins}–${r.losses}`
}

/** Who's ahead in a live or finished duel: 'me', 'them' or 'even'. */
export function duelLeader(d: {
  myPct: number | null
  theirPct: number | null
}) {
  if (d.myPct === null || d.theirPct === null || d.myPct === d.theirPct)
    return 'even' as const
  return d.myPct > d.theirPct ? ('me' as const) : ('them' as const)
}
