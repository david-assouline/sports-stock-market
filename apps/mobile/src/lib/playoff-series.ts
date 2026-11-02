export interface SeriesTeam {
  name: string
  wins: number
  id: string | null
  ticker: string | null
  teamName: string | null
  color: string | null
  secondary: string | null
  price: number | null
}

export interface Series {
  teams: [SeriesTeam, SeriesTeam]
  over: boolean
  lastGame: string | null
  nextGame: string | null
}

/** "Oilers lead 3–1", "Series tied 2–2", "Oilers won 4–2". */
export function seriesLine(s: Series) {
  const [a, b] = s.teams
  const lead = a.wins >= b.wins ? a : b
  const trail = lead === a ? b : a
  const name = lead.teamName ?? lead.name
  const score = `${lead.wins}–${trail.wins}`
  if (s.over) return `${name} won ${score}`
  if (a.wins === b.wins) return `Series tied ${score}`
  return `${name} lead ${score}`
}
