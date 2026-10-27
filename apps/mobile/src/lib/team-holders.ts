import { knownAvatar } from '@/lib/account'
import { n, unwrap, useQuery } from '@/lib/queries'
import { playerName } from '@/lib/player-name'
import { supabase } from '@/lib/supabase'

interface HolderRow {
  rank: number | string
  user_id: string
  username: string | null
  avatar_key: string | null
  quantity: number | string
  average_cost: number | string
  value: number | string
  gain_pct: number | string | null
}

export function useTeamHolders(teamId: string) {
  return useQuery(`team-holders:${teamId}`, async () => {
    const rows = (await unwrap(
      supabase.rpc('get_team_top_holders', { p_team_id: teamId })
    )) as HolderRow[]
    return rows.map((row) => ({
      rank: n(row.rank),
      userId: row.user_id,
      username: playerName(row.username),
      avatarKey: knownAvatar(row.avatar_key),
      quantity: n(row.quantity),
      averageCost: n(row.average_cost),
      value: n(row.value),
      gainPct: row.gain_pct === null ? null : n(row.gain_pct),
    }))
  })
}
