import { useQuery, n, unwrap } from '@/lib/queries'
import { useAuth } from '@/lib/auth'
import { supabase } from '@/lib/supabase'

/** Most teams a player can watch (enforced by watch_team). */
export const WATCH_LIMIT = 20

export interface Watch {
  teamId: string
  /** Push when the price reaches this; cleared once it fires. */
  targetPrice: number | null
  targetAbove: boolean | null
}

/** The signed-in player's watched teams, by team id. */
export function useWatchlist() {
  const { session } = useAuth()
  const uid = session?.user.id
  return useQuery(
    `watchlist:${uid}`,
    async (): Promise<Map<string, Watch>> => {
      const rows = await unwrap(
        supabase
          .from('watched_teams')
          .select('team_id, target_price, target_above')
          .eq('user_id', uid ?? '')
      )
      return new Map(
        rows.map((r) => [
          r.team_id,
          {
            teamId: r.team_id,
            targetPrice: r.target_price === null ? null : n(r.target_price),
            targetAbove: r.target_above,
          },
        ])
      )
    },
    !!uid
  )
}

export async function watchTeam(teamId: string, on: boolean) {
  const { error } = await supabase.rpc('watch_team', {
    p_team: teamId,
    p_on: on,
  })
  if (error) throw error
}

/** Sets the team's alert price (watching it if needed), or clears it with null. */
export async function setPriceAlert(teamId: string, target: number | null) {
  const { error } = await supabase.rpc('set_price_alert', {
    p_team: teamId,
    p_target: target,
  })
  if (error) throw error
}

/** "5", "5.3", "5.30" → 5.3; anything else → null. */
export function parseAlertPrice(text: string): number | null {
  const cleaned = text.trim().replace(',', '.')
  if (!/^\d{1,3}(\.\d{0,2})?$/.test(cleaned)) return null
  const value = Number(cleaned)
  return value > 0 && value <= 100 ? value : null
}
