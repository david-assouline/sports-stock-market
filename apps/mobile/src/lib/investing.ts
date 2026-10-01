import { useAuth } from '@/lib/auth'
import { n, useQuery } from '@/lib/queries'
import { errorMessage, supabase } from '@/lib/supabase'

export type ActivityKind = 'all' | 'trades' | 'seasons'
export interface ActivityCursor {
  at: string
  id: string
}
export interface ActivityEntry {
  id: string
  type: string
  quantity: number | null
  price_per_share: number | null
  amount: number
  fee: number
  balance_after: number
  status: string
  created_at: string
  cost_basis: number | null
  realized_pnl: number | null
  team_id: string | null
  team_name: string | null
  sport: string | null
  season_year: number | null
  champion_name: string | null
  fresh_start: boolean
}

export function useActivityPage(
  userId: string | undefined,
  kind: ActivityKind,
  teamId?: string,
  cursor?: ActivityCursor
) {
  const { session } = useAuth()
  const uid = userId ?? session?.user.id
  return useQuery(
    `activity:${uid}:${kind}:${teamId}:${cursor?.at}:${cursor?.id}`,
    async () => {
      const { data, error } = await supabase.rpc('get_player_activity', {
        p_user_id: uid,
        p_kind: kind,
        p_team_id: teamId ?? null,
        p_before: cursor?.at ?? null,
        p_before_id: cursor?.id ?? null,
        p_limit: 30,
      })
      if (error) throw new Error(errorMessage(error))
      return (data as ActivityEntry[]).map((r) => ({
        ...r,
        amount: n(r.amount),
        fee: n(r.fee),
        balance_after: n(r.balance_after),
        quantity: r.quantity === null ? null : n(r.quantity),
        price_per_share:
          r.price_per_share === null ? null : n(r.price_per_share),
        cost_basis: r.cost_basis === null ? null : n(r.cost_basis),
        realized_pnl: r.realized_pnl === null ? null : n(r.realized_pnl),
      }))
    },
    !!uid
  )
}

export interface InvestingSummary {
  since: string
  amount: number
  cost: number
  unknown: number
}

export function useInvestingSummary(userId?: string) {
  const { session } = useAuth()
  const uid = userId ?? session?.user.id
  return useQuery(
    `investing-summary:${uid}`,
    async () => {
      const { data, error } = await supabase.rpc('get_investing_summary', {
        p_user_id: uid,
      })
      if (error) throw new Error(errorMessage(error))
      const r = data as {
        since: string
        realized_pnl: number
        cost_basis: number
        unknown_count: number
      }
      return {
        since: r.since,
        amount: n(r.realized_pnl),
        cost: n(r.cost_basis),
        unknown: n(r.unknown_count),
      }
    },
    !!uid
  )
}

export interface SeasonResult {
  id: string
  sport: string
  season_year: number
  payout_per_share: number
  completed_at: string
  champion_name: string
}
export function useSeasonResults() {
  return useQuery('season-results', async () => {
    const { data, error } = await supabase.rpc('get_season_results')
    if (error) throw new Error(errorMessage(error))
    return data as SeasonResult[]
  })
}

export interface TeamGame {
  checked_at: number
  id: string
  commence_time: string
  home_team: string
  away_team: string
  scores: { name: string; score: string }[] | null
  last_update: string | null
  updated_at: string
}
export function useTeamGame(teamId: string) {
  return useQuery(
    `team-game:${teamId}`,
    async () => {
      const { data, error } = await supabase.rpc('get_team_game', {
        p_team_id: teamId,
      })
      if (error) throw new Error(errorMessage(error))
      return data ? { ...(data as TeamGame), checked_at: Date.now() } : null
    },
    !!teamId
  )
}
