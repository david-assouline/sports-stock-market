/** A game as the games table stores it. */
export interface DayGame {
  id: string
  commence_time: string
  home_team: string
  away_team: string
  scores: { name: string; score: string }[] | null
  completed?: boolean | null
}

export interface DayTeam {
  id: string
  fullName: string
  league: string
}

export interface GameRow<T extends DayTeam> {
  game: DayGame
  home: T | undefined
  away: T | undefined
  /** The player holds or watches one of the two teams. */
  mine: boolean
}

/** Local midnight `offset` days from `now`, and the next one, in epoch ms. */
export function dayBounds(now: Date, offset: number) {
  const start = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() + offset
  )
  const end = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() + offset + 1
  )
  return { start: start.getTime(), end: end.getTime() }
}

/**
 * Matches the day's games to listed teams (by full name, within the sport),
 * keeps the chosen sport, and puts the player's games first, each part in
 * kickoff order. Games with neither team listed are dropped.
 */
export function gameDayRows<T extends DayTeam>(
  games: readonly DayGame[],
  teams: readonly T[],
  { mine, sport }: { mine: ReadonlySet<string>; sport: string | null }
): { mine: GameRow<T>[]; others: GameRow<T>[] } {
  const byName = new Map(teams.map((t) => [t.fullName, t] as const))
  const rows = games
    .map((game) => {
      const home = byName.get(game.home_team)
      const away = byName.get(game.away_team)
      return {
        game,
        home,
        away,
        mine: !!(home && mine.has(home.id)) || !!(away && mine.has(away.id)),
      }
    })
    .filter((r) => r.home || r.away)
    .filter((r) => !sport || (r.home ?? r.away)?.league === sport)
    .sort(
      (a, b) =>
        Date.parse(a.game.commence_time) - Date.parse(b.game.commence_time)
    )
  return {
    mine: rows.filter((r) => r.mine),
    others: rows.filter((r) => !r.mine),
  }
}

/** A team's score in a game, or null before there is one. */
export function scoreOf(game: DayGame, fullName: string): number | null {
  const hit = game.scores?.find((s) => s.name === fullName)
  const value = hit ? Number(hit.score) : NaN
  return Number.isFinite(value) ? value : null
}
