import { useEffect, useState } from 'react'

import { supabase } from '@/lib/supabase'

// Official primary + secondary colors for every team, loaded once per app
// session (124 small rows) so crests don't need every RPC to carry them.

export interface TeamColorEntry {
  primary: string
  secondary: string | null
}

type ColorMap = Map<string, TeamColorEntry>

let cache: ColorMap | null = null
let inflight: Promise<ColorMap> | null = null

const key = (league: string, ticker: string) =>
  `${league}:${ticker}`.toUpperCase()

function load(): Promise<ColorMap> {
  if (cache) return Promise.resolve(cache)
  if (!inflight) {
    inflight = (async () => {
      const { data, error } = await supabase
        .from('teams')
        .select('sport, team_abbreviation, color, secondary_color')
      if (error) throw error
      const map: ColorMap = new Map()
      for (const row of (data ?? []) as {
        sport: string
        team_abbreviation: string
        color: string
        secondary_color: string | null
      }[]) {
        map.set(key(row.sport, row.team_abbreviation), {
          primary: row.color,
          secondary: row.secondary_color,
        })
      }
      cache = map
      return map
    })().catch((e: unknown) => {
      inflight = null // let the next mount retry
      throw e
    })
  }
  return inflight
}

/** A team's official colors, or undefined until loaded (or if unknown). */
export function useTeamColors(
  league: string | undefined,
  ticker: string
): TeamColorEntry | undefined {
  // The loaded map lives in state (not read straight from the module) so the
  // React Compiler's memoization sees it change when the load finishes.
  const [colors, setColors] = useState(() => cache)

  useEffect(() => {
    let live = true
    load()
      .then((map) => {
        if (live) setColors(map)
      })
      .catch((e: unknown) => {
        console.warn('[team-colors] load failed', e)
      })
    return () => {
      live = false
    }
  }, [])

  return league && colors ? colors.get(key(league, ticker)) : undefined
}
