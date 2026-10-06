import { useAuth } from '@/lib/auth'
import { n, unwrap, useQuery, type League } from '@/lib/queries'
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
          username: t.username ?? 'player',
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
