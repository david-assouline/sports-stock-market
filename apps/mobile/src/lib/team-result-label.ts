export interface LatestTeamResult {
  team_id: string
  id: string
  commence_time: string
  home_team: string
  away_team: string
  scores: { name: string; score: string }[] | null
}

/** A final result from this team's perspective; missing scores never become zero. */
export function teamResultLabel(
  game: LatestTeamResult | undefined,
  fullName: string,
  teams: readonly { fullName: string; ticker: string }[]
): { summary: string; date: string } | null {
  if (!game) return null
  const matches = (a: string, b: string) => a.toLowerCase() === b.toLowerCase()
  const atHome = matches(game.home_team, fullName)
  if (!atHome && !matches(game.away_team, fullName)) return null
  const opponent = atHome ? game.away_team : game.home_team
  const score = (name: string) => {
    const raw = game.scores?.find((s) => matches(s.name, name))?.score
    return raw !== undefined && /^\d+$/.test(raw) ? Number(raw) : NaN
  }
  const own = score(fullName)
  const other = score(opponent)
  const date = new Date(game.commence_time)
  if (
    !Number.isSafeInteger(own) ||
    !Number.isSafeInteger(other) ||
    !Number.isFinite(date.getTime())
  )
    return null
  const result = own > other ? 'W' : own < other ? 'L' : 'T'
  const opponentLabel =
    teams.find((t) => matches(t.fullName, opponent))?.ticker ?? opponent
  return {
    summary: `${result} ${own}–${other} ${atHome ? 'vs' : '@'} ${opponentLabel}`,
    date: `Final · ${date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}`,
  }
}
