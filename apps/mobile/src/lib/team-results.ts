import { useQuery, unwrap } from '@/lib/queries'
import { supabase } from '@/lib/supabase'
import type { LatestTeamResult } from '@/lib/team-result-label'

/** One bounded batch per screen, never a request per card. */
export function useTeamResults(teamIds: readonly string[]) {
  const ids = [...new Set(teamIds)].sort().slice(0, 12)
  return useQuery(
    `team-results:${ids.join(',')}`,
    async () => {
      const rows = await unwrap(
        supabase.rpc('get_team_latest_results', { p_team_ids: ids })
      )
      return rows as LatestTeamResult[]
    },
    ids.length > 0
  )
}
