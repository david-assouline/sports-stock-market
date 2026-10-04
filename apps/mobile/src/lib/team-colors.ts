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
const listeners = new Set<() => void>()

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
      listeners.forEach((notify) => notify())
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
  const [, rerender] = useState(0)

  useEffect(() => {
    if (cache) return
    const notify = () => rerender((n) => n + 1)
    listeners.add(notify)
    load().catch((e: unknown) => {
      console.warn('[team-colors] load failed', e)
    })
    return () => {
      listeners.delete(notify)
    }
  }, [])

  return league && cache ? cache.get(key(league, ticker)) : undefined
}
