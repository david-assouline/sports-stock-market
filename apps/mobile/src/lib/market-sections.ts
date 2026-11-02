export interface SectionTeam {
  id: string
  /** Next game's lock time (epoch ms) when the team plays within about a day. */
  locksAt: number | null
}

export interface MarketSection<T> {
  key: 'mine' | 'today' | 'everyone' | 'results'
  title: string
  data: T[]
}

/**
 * Splits the (already filtered and sorted) market into "Your teams",
 * "Playing soon" (a game within about a day) and "Everyone". A search or a
 * custom sort reads better as one list, so `flat` gives a single "Results"
 * section. The favorite team leads whichever section it lands in.
 */
export function marketSections<T extends SectionTeam>(
  teams: T[],
  {
    held,
    favoriteId,
    flat,
  }: { held: Set<string>; favoriteId: string | null; flat: boolean }
): MarketSection<T>[] {
  const pinned = (list: T[]) => {
    const fav = list.find((t) => t.id === favoriteId)
    return fav ? [fav, ...list.filter((t) => t !== fav)] : list
  }
  if (flat)
    return teams.length
      ? [{ key: 'results', title: 'Results', data: pinned(teams) }]
      : []
  const mine = teams.filter((t) => held.has(t.id))
  const today = teams.filter((t) => !held.has(t.id) && t.locksAt !== null)
  const rest = teams.filter((t) => !held.has(t.id) && t.locksAt === null)
  const sections: MarketSection<T>[] = [
    { key: 'mine', title: 'Your teams', data: pinned(mine) },
    { key: 'today', title: 'Playing soon', data: pinned(today) },
    { key: 'everyone', title: 'Everyone', data: pinned(rest) },
  ]
  return sections.filter((s) => s.data.length > 0)
}
