import { useFocusEffect } from 'expo-router'
import { useCallback, useEffect, useRef, useReducer } from 'react'

import { AppState } from 'react-native'
import { boundedRead, readReducer } from '@/lib/query-state'
import { TradeFailure } from '@/lib/trade-state'

import { useAuth } from '@/lib/auth'
import { supabase } from '@/lib/supabase'

// ---------------------------------------------------------------------------
// Tiny query hook: load on mount, refetch when the screen regains focus,
// pull-to-refresh via `refresh`. Enough for this app without a cache library.
// ---------------------------------------------------------------------------

export interface QueryState<T> {
  data: T | undefined
  error: string | null
  loading: boolean
  refreshing: boolean
  refresh: () => Promise<void>
}

export function useQuery<T>(
  key: string,
  fetcher: () => Promise<T>,
  enabled = true
): QueryState<T> {
  const { session } = useAuth()
  // Even public queries must not keep a previous account's personalized output.
  const scopedKey = `${session?.user.id ?? 'guest'}:${key}`
  const [result, dispatch] = useReducer(readReducer<T>, undefined)
  const fetcherRef = useRef(fetcher)
  useEffect(() => {
    fetcherRef.current = fetcher
  })
  const seqRef = useRef(0)

  const run = useCallback(async () => {
    if (!enabled) return
    const request = ++seqRef.current
    dispatch({ type: 'start', key: scopedKey, request })
    try {
      const data = await boundedRead(() => fetcherRef.current())
      if (request === seqRef.current)
        dispatch({ type: 'success', key: scopedKey, request, data })
    } catch {
      if (request === seqRef.current)
        dispatch({
          type: 'failure',
          key: scopedKey,
          request,
          error:
            'Could not load the latest data. Check your connection and retry.',
        })
    }
  }, [scopedKey, enabled])

  useFocusEffect(
    useCallback(() => {
      void run()
      const sub = AppState.addEventListener('change', (state) => {
        if (state === 'active') void run()
      })
      return () => {
        sub.remove()
        const request = seqRef.current++
        dispatch({ type: 'cancel', request })
      }
    }, [run])
  )

  const current = enabled && result?.key === scopedKey ? result : undefined
  return {
    data: current?.data,
    error: current?.error ?? null,
    loading: enabled && current?.data === undefined && !current?.error,
    refreshing: current?.pending ?? false,
    refresh: run,
  }
}

export async function unwrap<T>(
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
  /** Official second team color (crest chevron). */
  secondaryColor: string | null
  price: number
  changePct: number
  probability: number
  isLocked: boolean
  lockReason: string | null
  /** When trading locks before the team's next game (ms), within a day. */
  locksAt: number | null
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

export const n = (v: unknown) => Number(v ?? 0)

interface MarketRow {
  id: string
  full_name: string
  team_name: string
  abbreviation: string
  sport: League
  color: string
  secondary_color?: string | null
  price: number | string
  prev_price: number | string | null
  probability: number | string
  is_locked: boolean
  lock_reason: string | null
  sparkline: (number | string)[] | null
  locks_at?: string | null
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
    secondaryColor: r.secondary_color ?? null,
    price,
    changePct: prev && prev > 0 ? ((price - prev) / prev) * 100 : 0,
    probability: n(r.probability),
    isLocked: r.is_locked,
    lockReason: r.lock_reason,
    locksAt: r.locks_at ? Date.parse(r.locks_at) : null,
    sparkline: (r.sparkline ?? []).map(n),
  }
}

export async function fetchMarket(): Promise<MarketTeam[]> {
  const rows = await unwrap(supabase.rpc('get_market'))
  return (rows as MarketRow[]).map(toMarketTeam)
}

// ---------------------------------------------------------------------------
// Hooks
// ---------------------------------------------------------------------------

export function useMarket(enabled = true) {
  return useQuery('market', fetchMarket, enabled)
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

/** Ids of the teams the signed-in player holds (for Market's lock chips). */
export function useHeldTeamIds() {
  const { session } = useAuth()
  const uid = session?.user.id
  return useQuery(
    `held-teams:${uid}`,
    async (): Promise<Set<string>> => {
      const rows = await unwrap(
        supabase
          .from('holdings')
          .select('team_id')
          .eq('user_id', uid ?? '')
          .gt('quantity', 0)
      )
      return new Set(rows.map((r) => r.team_id))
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
      const dayAgo = new Date(Date.now() - 20 * 3_600_000).toISOString()
      const [profileRow, holdingRows, market, previous] = await Promise.all([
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
        // Yesterday's close: the latest daily snapshot at least ~a day old.
        supabase
          .from('portfolio_history')
          .select('total_value')
          .eq('user_id', uid ?? '')
          .lte('snapshot_at', dayAgo)
          .order('snapshot_at', { ascending: false })
          .limit(1)
          .maybeSingle(),
      ])
      if (previous.error) throw new Error(previous.error.message)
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
      const total = balance + holdingsValue
      // Change since yesterday's snapshot. A team's 24h move would overstate it
      // for shares bought today, so we compare whole-portfolio values instead.
      const previousTotal = previous.data ? n(previous.data.total_value) : total
      const dayChange = total - previousTotal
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
        dayChangePct: previousTotal > 0 ? (dayChange / previousTotal) * 100 : 0,
      }
    },
    !!uid
  )
}

/** Daily portfolio snapshots, oldest first; `days` null is everything. */
export function usePortfolioHistory(days: number | null) {
  const { session } = useAuth()
  const uid = session?.user.id
  return useQuery(
    `history:${uid}:${days ?? 'all'}`,
    async () => {
      let query = supabase
        .from('portfolio_history')
        .select('total_value, snapshot_at')
        .eq('user_id', uid ?? '')
      if (days !== null)
        query = query.gte(
          'snapshot_at',
          new Date(Date.now() - days * 86_400_000).toISOString()
        )
      // One snapshot a day, so the 1000-row page covers over two years.
      const rows = await unwrap(
        query.order('snapshot_at', { ascending: false }).limit(1000)
      )
      return rows
        .map((r) => ({ t: Date.parse(r.snapshot_at), price: n(r.total_value) }))
        .reverse()
    },
    !!uid
  )
}

/** The highest value the portfolio has reached (kept by the game layer). */
export function usePortfolioPeak() {
  const { session } = useAuth()
  const uid = session?.user.id
  return useQuery(
    `peak:${uid}`,
    async () => {
      const { data, error } = await supabase
        .from('game_states')
        .select('peak_value')
        .eq('user_id', uid ?? '')
        .maybeSingle()
      if (error) throw new Error(error.message)
      return data ? n(data.peak_value) : null
    },
    !!uid
  )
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
      return (rows as { ts: string; price: number }[]).map((r) => ({
        t: Date.parse(r.ts),
        price: n(r.price),
      }))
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
  if (error) {
    // P0001 = our own RAISE EXCEPTION with a player-facing message
    // (locked team, not enough coins, …). Anything else is unexpected.
    if (error.code === 'P0001') throw new TradeFailure(error.message, false)
    throw new TradeFailure(
      'We could not confirm this trade. Check Activity before placing another order.',
      true
    )
  }
  return data as {
    /** Only the first completed trade across this account's devices is true. */
    is_first_trade?: boolean
    balance_after: number
    holding_quantity: number
    price: number
    amount: number
    realized_gain?: number
    realized_gain_pct?: number
  }
}

/** How many players bought a team today (New York day). Guests can read it. */
export function useTeamBuyersToday(teamId: string | undefined) {
  return useQuery(
    `team-buyers:${teamId}`,
    async () =>
      n(
        await unwrap(
          supabase.rpc('get_team_buyers_today', { p_team_id: teamId ?? '' })
        )
      ),
    !!teamId
  )
}

/** Social proof starts at a few buyers, so a quiet team doesn't look dead. */
export const MIN_BUYERS_SHOWN = 3
