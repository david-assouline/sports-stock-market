/**
 * HOUSE TRADING SERVICE
 *
 * One cron tick of house-account trading. Trades go through
 * execute_house_trade, which runs the normal player trade functions, so every
 * price, lock, season, floor and balance rule applies.
 */

import { randomInt } from 'node:crypto'
import { createClient } from '@supabase/supabase-js'
import {
  planHouseTrades,
  type HouseAccount,
  type HouseTrade,
  type TradableTeam,
} from './house-trading-plan'

export interface HouseTradingResult {
  skipped?: string
  attempted: number
  completed: number
  errors: string[]
}

// Players are mostly awake 8:00–23:59 Toronto time; trade only then.
const OPEN_HOUR = 8

const cents = (n: unknown) => Math.round(Number(n) * 100)

export async function runHouseTrades(
  now = new Date()
): Promise<HouseTradingResult> {
  const result: HouseTradingResult = { attempted: 0, completed: 0, errors: [] }
  const hour = Number(
    new Intl.DateTimeFormat('en-CA', {
      timeZone: 'America/Toronto',
      hour: 'numeric',
      hourCycle: 'h23',
    }).format(now)
  )
  if (hour < OPEN_HOUR) return { ...result, skipped: 'overnight' }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !serviceKey) throw new Error('Supabase configuration not found')
  const supabase = createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  })

  const { data: house, error: houseError } = await supabase
    .from('house_accounts')
    .select('user_id')
  if (houseError) throw new Error(houseError.message)
  const ids = (house ?? []).map((h: { user_id: string }) => h.user_id)
  if (!ids.length) return { ...result, skipped: 'no house accounts' }

  // House holdings already pass 600 rows, so page past PostgREST's 1000-row
  // cap rather than plan trades against a truncated book.
  const loadHoldings = async () => {
    const rows: { user_id: string; team_id: string; quantity: number }[] = []
    for (let offset = 0; ; offset += 1000) {
      const { data, error } = await supabase
        .from('holdings')
        .select('user_id,team_id,quantity')
        .in('user_id', ids)
        .order('id', { ascending: true })
        .range(offset, offset + 999)
      if (error) return { data: null, error }
      rows.push(...(data ?? []))
      if (!data || data.length < 1000) return { data: rows, error: null }
    }
  }

  const [users, holdings, prices, settings, payouts] = await Promise.all([
    supabase.from('users').select('id,balance').in('id', ids),
    loadHoldings(),
    supabase
      .from('team_prices')
      .select('team_id,current_price,teams!inner(sport,is_locked)'),
    supabase.from('sport_settings').select('sport,is_active'),
    supabase.from('season_payouts').select('sport').eq('status', 'PENDING'),
  ])
  for (const r of [users, holdings, prices, settings, payouts]) {
    if (r.error) throw new Error(r.error.message)
  }

  const active = new Set(
    (settings.data ?? [])
      .filter((s: { is_active: boolean }) => s.is_active)
      .map((s: { sport: string }) => s.sport)
  )
  const pending = new Set(
    (payouts.data ?? []).map((p: { sport: string }) => p.sport)
  )
  type PriceRow = {
    team_id: string
    current_price: number
    teams: { sport: string; is_locked: boolean }
  }
  const teams: TradableTeam[] = ((prices.data ?? []) as unknown as PriceRow[])
    .filter(
      (p) =>
        active.has(p.teams.sport) &&
        !pending.has(p.teams.sport) &&
        !p.teams.is_locked
    )
    .map((p) => ({ id: p.team_id, priceCents: cents(p.current_price) }))

  const accounts: HouseAccount[] = (
    (users.data ?? []) as { id: string; balance: number }[]
  ).map((u) => ({
    id: u.id,
    balanceCents: cents(u.balance),
    holdings: (holdings.data ?? [])
      .filter((h) => h.user_id === u.id)
      .map((h) => ({ teamId: h.team_id, quantity: h.quantity })),
  }))

  const trades: HouseTrade[] = planHouseTrades(accounts, teams, randomInt)
  for (const trade of trades) {
    result.attempted++
    const { error } = await supabase.rpc('execute_house_trade', {
      p_user_id: trade.userId,
      p_team_id: trade.teamId,
      p_side: trade.side,
      p_quantity: trade.quantity,
    })
    // A team can lock between planning and trading; skip it and move on.
    if (error) result.errors.push(`${trade.side}: ${error.message}`)
    else result.completed++
  }
  return result
}
