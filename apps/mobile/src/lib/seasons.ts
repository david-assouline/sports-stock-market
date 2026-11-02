import type { League } from '@/lib/queries'
import { useQuery } from '@/lib/queries'
import { supabase } from '@/lib/supabase'

export interface OffseasonSport {
  sport: League
  isActive: boolean
  /** YYYY-MM-DD the sport is due back, when known. */
  returnsOn: string | null
  /** What the return is called, such as "Opening Day". */
  returnsLabel: string | null
  reopenedAt: string | null
  reminded: boolean
}

/** Sports off between seasons, plus any that came back in the last week. */
export function useOffseasonSports() {
  return useQuery('offseason-sports', async (): Promise<OffseasonSport[]> => {
    const { data, error } = await supabase.rpc('get_offseason_sports')
    if (error) throw new Error(error.message)
    return (
      (data ?? []) as {
        sport: League
        is_active: boolean
        returns_on: string | null
        returns_label: string | null
        reopened_at: string | null
        reminded: boolean
      }[]
    ).map((r) => ({
      sport: r.sport,
      isActive: r.is_active,
      returnsOn: r.returns_on,
      returnsLabel: r.returns_label,
      reopenedAt: r.reopened_at,
      reminded: r.reminded,
    }))
  })
}

export async function setSeasonReminder(sport: League, on: boolean) {
  const { error } = await supabase.rpc('set_season_reminder', {
    p_sport: sport,
    p_on: on,
  })
  if (error) throw new Error(error.message)
}

/** "Back Mar 25 for Opening Day", "Back Mar 25", or "Back next season". */
export function returnLine(
  s: Pick<OffseasonSport, 'returnsOn' | 'returnsLabel'>
) {
  if (!s.returnsOn) return 'Back next season'
  const day = new Date(`${s.returnsOn}T12:00:00Z`).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  })
  return s.returnsLabel ? `Back ${day} for ${s.returnsLabel}` : `Back ${day}`
}
