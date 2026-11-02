import { n, useQuery, type League } from '@/lib/queries'
import { seriesLine, type Series, type SeriesTeam } from '@/lib/playoff-series'
import { supabase } from '@/lib/supabase'

export interface Playoffs {
  sport: League
  seasonYear: number | null
  live: boolean
  series: Series[]
}

/** A sport's postseason series (the latest one by default). */
export function usePlayoffs(sport: League | undefined, season?: number) {
  return useQuery(
    `playoffs:${sport}:${season ?? 'latest'}`,
    async (): Promise<Playoffs> => {
      const { data, error } = await supabase.rpc('get_playoff_series', {
        p_sport: sport,
        ...(season ? { p_season: season } : {}),
      })
      if (error) throw new Error(error.message)
      const d = data as {
        sport: League
        season_year: number | null
        live: boolean | null
        series: {
          teams: {
            name: string
            wins: number | string
            id: string | null
            ticker: string | null
            team_name: string | null
            color: string | null
            secondary: string | null
            price: number | string | null
          }[]
          over: boolean
          last_game: string | null
          next_game: string | null
        }[]
      }
      const team = (t: (typeof d.series)[number]['teams'][number]) => ({
        name: t.name,
        wins: n(t.wins),
        id: t.id,
        ticker: t.ticker,
        teamName: t.team_name,
        color: t.color,
        secondary: t.secondary,
        price: t.price === null ? null : n(t.price),
      })
      return {
        sport: d.sport,
        seasonYear: d.season_year,
        live: !!d.live,
        series: d.series.flatMap((s) => {
          const [a, b] = s.teams
          return a && b
            ? [
                {
                  teams: [team(a), team(b)] as [SeriesTeam, SeriesTeam],
                  over: s.over,
                  lastGame: s.last_game,
                  nextGame: s.next_game,
                },
              ]
            : []
        }),
      }
    },
    !!sport
  )
}

/** Sports whose playoffs are on right now. */
export function useLivePlayoffs() {
  return useQuery('playoffs:live', async () => {
    const { data, error } = await supabase.rpc('get_live_playoffs')
    if (error) throw new Error(error.message)
    return ((data ?? []) as { sport: League; season_year: number }[]).map(
      (r) => r.sport
    )
  })
}

export { seriesLine, type Series, type SeriesTeam }
