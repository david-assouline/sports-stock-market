import { useCallback, useRef, useState } from 'react'

import { useAuth } from '@/lib/auth'
import { n, unwrap, useQuery, type League } from '@/lib/queries'
import { playerName } from '@/lib/player-name'
import { supabase } from '@/lib/supabase'

export type ActivityScope = 'everyone' | 'following'

export interface MarketActivity {
  id: string
  type: 'BUY' | 'SELL'
  userId: string
  username: string
  avatarKey: string | null
  teamId: string
  teamName: string
  ticker: string
  league: League
  color: string
  quantity: number
  price: number
  amount: number
  createdAt: string
}

interface ActivityJson {
  items: {
    id: string
    type: 'BUY' | 'SELL'
    user_id: string
    username: string | null
    avatar_key: string | null
    team_id: string
    full_name: string
    ticker: string
    league: League
    color: string
    quantity: number | string
    price: number | string
    amount: number | string
    created_at: string
  }[]
  has_more: boolean
}

export function useMarketActivity(scope: ActivityScope, limit = 5) {
  const { session } = useAuth()
  return useQuery(
    `market-activity:${scope}:${limit}`,
    async () => {
      const data = (await unwrap(
        supabase.rpc('get_market_activity', {
          p_scope: scope,
          p_limit: limit,
          p_offset: 0,
        })
      )) as ActivityJson
      return {
        items: data.items.map((t): MarketActivity => ({
          id: t.id,
          type: t.type,
          userId: t.user_id,
          username: playerName(t.username),
          avatarKey: t.avatar_key,
          teamId: t.team_id,
          teamName: t.full_name,
          ticker: t.ticker,
          league: t.league,
          color: t.color,
          quantity: n(t.quantity),
          price: n(t.price),
          amount: Math.abs(n(t.amount)),
          createdAt: t.created_at,
        })),
        hasMore: data.has_more,
      }
    },
    !!session
  )
}

export type ReactionKey = 'fire' | 'clap'

/** The one reaction set (stored as keys, drawn as emoji). */
export const REACTIONS: readonly {
  key: ReactionKey
  emoji: string
  label: string
}[] = [
  { key: 'fire', emoji: '🔥', label: 'Fire' },
  { key: 'clap', emoji: '👏', label: 'Applause' },
]

interface ReactionRow {
  transaction_id: string
  user_id: string
  reaction: ReactionKey
}

export interface ReactionState {
  count: number
  mine: boolean
  /** A change for this reaction is still in flight. */
  busy: boolean
}

/**
 * Reaction counts for the visible activity rows, with optimistic one-tap
 * toggles. Reactions are not trades: a failed toggle simply reverts.
 */
export function useActivityReactions(ids: string[]) {
  const { session } = useAuth()
  const me = session?.user.id
  const key = ids.join(',')
  const query = useQuery(
    `activity-reactions:${key}`,
    async () =>
      (await unwrap(
        supabase
          .from('activity_reactions')
          .select('transaction_id, user_id, reaction')
          .in('transaction_id', ids)
          .limit(2000)
      )) as ReactionRow[],
    !!session && ids.length > 0
  )
  // What this player has chosen since the last read, keyed `${id}:${reaction}`.
  const [overrides, setOverrides] = useState<Record<string, boolean>>({})
  const [pending, setPending] = useState<Record<string, boolean>>({})
  const inFlight = useRef(new Set<string>())

  const rows = query.data
  const get = useCallback(
    (id: string, reaction: ReactionKey): ReactionState => {
      const k = `${id}:${reaction}`
      let count = 0
      let serverMine = false
      for (const r of rows ?? []) {
        if (r.transaction_id !== id || r.reaction !== reaction) continue
        count += 1
        if (r.user_id === me) serverMine = true
      }
      const mine = overrides[k] ?? serverMine
      return {
        count: count - (serverMine ? 1 : 0) + (mine ? 1 : 0),
        mine,
        busy: !!pending[k],
      }
    },
    [rows, me, overrides, pending]
  )

  const toggle = useCallback(
    async (id: string, reaction: ReactionKey) => {
      const k = `${id}:${reaction}`
      if (!me || inFlight.current.has(k)) return
      inFlight.current.add(k)
      const was = get(id, reaction).mine
      setOverrides((o) => ({ ...o, [k]: !was }))
      setPending((p) => ({ ...p, [k]: true }))
      try {
        const { error } = was
          ? await supabase
              .from('activity_reactions')
              .delete()
              .eq('transaction_id', id)
              .eq('user_id', me)
              .eq('reaction', reaction)
          : await supabase
              .from('activity_reactions')
              .insert({ transaction_id: id, reaction })
        // 23505: already reacted (another device); the end state is right.
        if (error && error.code !== '23505') throw error
      } catch {
        setOverrides((o) => ({ ...o, [k]: was }))
      } finally {
        inFlight.current.delete(k)
        setPending((p) => ({ ...p, [k]: false }))
      }
    },
    [me, get]
  )

  return { get, toggle }
}
