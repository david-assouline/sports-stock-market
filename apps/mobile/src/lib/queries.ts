import { useFocusEffect } from 'expo-router'
import { useCallback, useEffect, useRef, useState } from 'react'

import { useAuth } from '@/lib/auth'
import { supabase } from '@/lib/supabase'

// ---------------------------------------------------------------------------
// Tiny query hook: load on mount, refetch when the screen regains focus,
// pull-to-refresh via `refresh`. Enough for this app without a cache library.
// ---------------------------------------------------------------------------

interface QueryState<T> {
  data: T | undefined
  error: string | null
  loading: boolean
  refreshing: boolean
  refresh: () => Promise<void>
}

function useQuery<T>(
  key: string,
  fetcher: () => Promise<T>,
  enabled = true
): QueryState<T> {
  const [data, setData] = useState<T>()
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(enabled)
  const [refreshing, setRefreshing] = useState(false)
  const fetcherRef = useRef(fetcher)
  useEffect(() => {
    fetcherRef.current = fetcher
  })

  const run = useCallback(async () => {
    try {
      const result = await fetcherRef.current()
      setData(result)
      setError(null)
    } catch (e) {
      setError(
        e instanceof Error ? e.message : 'Could not load. Pull to retry.'
      )
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    if (enabled) run()
  }, [key, enabled, run])

  useFocusEffect(
    useCallback(() => {
      if (enabled) run()
    }, [enabled, run])
  )

  const refresh = useCallback(async () => {
    setRefreshing(true)
    await run()
    setRefreshing(false)
  }, [run])

  return { data, error, loading, refreshing, refresh }
}

async function unwrap<T>(
  promise: PromiseLike<{ data: T; error: { message: string } | null }>
): Promise<NonNullable<T>> {
  const { data, error } = await promise
  if (error) throw new Error(error.message)
  if (data === null || data === undefined) throw new Error('No data')
  return data
}

// ---------------------------------------------------------------------------
// Types (numeric columns arrive as numbers or strings; normalise to number)
// ---------------------------------------------------------------------------

export type League = 'NFL' | 'NBA' | 'NHL' | 'MLB'

export interface MarketTeam {
  id: string
  fullName: string
  teamName: string
  ticker: string
  league: League
  color: string
  price: number
  changePct: number
  probability: number
  isLocked: boolean
  lockReason: string | null
  sparkline: number[]
}

export interface Holding {
  teamId: string
  quantity: number
  averageCost: number
  totalCost: number
  team: MarketTeam | undefined
  value: number
}

export interface Profile {
  id: string
  username: string
  balance: number
  deposits: number
}

export interface LeaderRow {
  rank: number
  userId: string
  username: string
  totalValue: number
  gainPct: number
  isMe: boolean
}

const n = (v: unknown) => Number(v ?? 0)

interface MarketRow {
  id: string
  full_name: string
  team_name: string
  abbreviation: string
  sport: League
  color: string
  price: number | string
  prev_price: number | string | null
  probability: number | string
  is_locked: boolean
  lock_reason: string | null
  sparkline: (number | string)[] | null
}

function toMarketTeam(r: MarketRow): MarketTeam {
  const price = n(r.price)
  const prev = r.prev_price === null ? null : n(r.prev_price)
  return {
    id: r.id,
    fullName: r.full_name,
    teamName: r.team_name,
    ticker: r.abbreviation,
    league: r.sport,
    color: r.color,
    price,
    changePct: prev && prev > 0 ? ((price - prev) / prev) * 100 : 0,
    probability: n(r.probability),
    isLocked: r.is_locked,
    lockReason: r.lock_reason,
    sparkline: (r.sparkline ?? []).map(n),
  }
}

async function fetchMarket(): Promise<MarketTeam[]> {
  const rows = await unwrap(supabase.rpc('get_market'))
  return (rows as MarketRow[]).map(toMarketTeam)
}

// ---------------------------------------------------------------------------
// Hooks
// ---------------------------------------------------------------------------

export function useMarket() {
  return useQuery('market', fetchMarket)
}

export function useProfile() {
  const { session } = useAuth()
  const uid = session?.user.id
  return useQuery(
    `profile:${uid}`,
    async (): Promise<Profile> => {
      const row = await unwrap(
        supabase
          .from('users')
          .select('id, username, balance, deposits')
          .eq('id', uid ?? '')
          .single()
      )
      return {
        id: row.id,
        username: row.username ?? 'player',
        balance: n(row.balance),
        deposits: n(row.deposits),
      }
    },
    !!uid
  )
}

/** Holdings priced off the market snapshot so value and % change agree everywhere. */
export function usePortfolio() {
  const { session } = useAuth()
  const uid = session?.user.id
  return useQuery(
    `portfolio:${uid}`,
    async () => {
      const [profileRow, holdingRows, market] = await Promise.all([
        unwrap(
          supabase
            .from('users')
            .select('id, username, balance, deposits')
            .eq('id', uid ?? '')
            .single()
        ),
        unwrap(
          supabase
            .from('holdings')
            .select('team_id, quantity, average_cost, total_cost')
            .eq('user_id', uid ?? '')
        ),
        fetchMarket(),
      ])
      const byId = new Map(market.map((t) => [t.id, t]))
      const holdings: Holding[] = holdingRows.map((h) => {
        const team = byId.get(h.team_id)
        const quantity = n(h.quantity)
        return {
          teamId: h.team_id,
          quantity,
          averageCost: n(h.average_cost),
          totalCost: n(h.total_cost),
          team,
          value: quantity * (team?.price ?? 0),
        }
      })
      const balance = n(profileRow.balance)
      const holdingsValue = holdings.reduce((s, h) => s + h.value, 0)
      const dayChange = holdings.reduce((s, h) => {
        const pct = h.team?.changePct ?? 0
        return s + (h.value - h.value / (1 + pct / 100))
      }, 0)
      const total = balance + holdingsValue
      return {
        profile: {
          id: profileRow.id,
          username: profileRow.username ?? 'player',
          balance,
          deposits: n(profileRow.deposits),
        } as Profile,
        holdings: holdings.sort((a, b) => b.value - a.value),
        market,
        balance,
        total,
        dayChange,
        dayChangePct:
          total - dayChange > 0 ? (dayChange / (total - dayChange)) * 100 : 0,
      }
    },
    !!uid
  )
}

export function usePortfolioHistory() {
  const { session } = useAuth()
  const uid = session?.user.id
  return useQuery(
    `history:${uid}`,
    async () => {
      const rows = await unwrap(
        supabase
          .from('portfolio_history')
          .select('total_value, snapshot_at')
          .eq('user_id', uid ?? '')
          .order('snapshot_at', { ascending: true })
          .limit(120)
      )
      return rows.map((r) => n(r.total_value))
    },
    !!uid
  )
}

export function useLeaderboard(limit = 50) {
  return useQuery(`leaderboard:${limit}`, async (): Promise<LeaderRow[]> => {
    const rows = await unwrap(
      supabase.rpc('get_leaderboard', { p_limit: limit })
    )
    return (
      rows as {
        rank: number
        user_id: string
        username: string
        total_value: number
        gain_pct: number
        is_me: boolean
      }[]
    ).map((r) => ({
      rank: n(r.rank),
      userId: r.user_id,
      username: r.username ?? 'player',
      totalValue: n(r.total_value),
      gainPct: n(r.gain_pct),
      isMe: r.is_me,
    }))
  })
}

export function useTeamHistory(teamId: string | undefined, days: number) {
  return useQuery(
    `team-history:${teamId}:${days}`,
    async () => {
      const rows = await unwrap(
        supabase.rpc('get_team_history', {
          p_team_id: teamId ?? '',
          p_days: days,
        })
      )
      return (rows as { ts: string; price: number }[]).map((r) => n(r.price))
    },
    !!teamId
  )
}

export async function trade(
  side: 'buy' | 'sell',
  teamId: string,
  quantity: number
) {
  const { data, error } = await supabase.rpc(
    side === 'buy' ? 'execute_buy' : 'execute_sell',
    {
      p_team_id: teamId,
      p_quantity: quantity,
    }
  )
  if (error) throw new Error(error.message)
  return data as {
    balance_after: number
    holding_quantity: number
    price: number
    amount: number
  }
}
