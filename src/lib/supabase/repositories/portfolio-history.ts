import { createClient } from '@/lib/supabase/server'
import type {
  PortfolioHistory,
  PortfolioHistoryInsert,
} from '@/lib/supabase/types'

export interface PortfolioDataPoint {
  date: string
  value: number
}

export async function getPortfolioHistory(
  userId: string,
  days: number
): Promise<PortfolioDataPoint[]> {
  const supabase = await createClient()

  const cutoffDate = new Date()
  cutoffDate.setDate(cutoffDate.getDate() - days)

  const { data: snapshots, error } = await supabase
    .from('portfolio_history')
    .select('total_value, snapshot_at')
    .eq('user_id', userId)
    .gte('snapshot_at', cutoffDate.toISOString())
    .order('snapshot_at', { ascending: true })

  if (error) {
    console.error('[PORTFOLIO_HISTORY] Error fetching history:', error)
    return []
  }

  // Transform to chart data format
  const historicalData = snapshots.map((snapshot) => ({
    date: new Date(snapshot.snapshot_at).toISOString().split('T')[0] ?? '',
    value: snapshot.total_value,
  }))

  // Get current real-time portfolio value
  const currentValue = await getCurrentPortfolioValue(userId)
  const today = new Date().toISOString().split('T')[0] ?? ''

  // Check if we already have a snapshot for today
  const hasToday = historicalData.some((point) => point.date === today)

  if (hasToday) {
    // Replace today's snapshot value with current real-time value
    return historicalData.map((point) =>
      point.date === today ? { ...point, value: currentValue } : point
    )
  } else {
    // Append today's current value as the last data point
    return [...historicalData, { date: today, value: currentValue }]
  }
}

async function getCurrentPortfolioValue(userId: string): Promise<number> {
  const supabase = await createClient()

  // Get user's cash balance and holdings in parallel
  const [userResult, holdingsResult] = await Promise.all([
    supabase.from('users').select('balance').eq('id', userId).single(),
    supabase.from('holdings').select('team_id, quantity').eq('user_id', userId),
  ])

  const cashBalance = userResult.data?.balance ?? 0

  if (!holdingsResult.data || holdingsResult.data.length === 0) {
    return cashBalance
  }

  // Get team IDs and fetch current prices
  const teamIds = holdingsResult.data.map((h) => h.team_id)
  const { data: teamPrices } = await supabase
    .from('team_prices')
    .select('team_id, current_price')
    .in('team_id', teamIds)

  if (!teamPrices) {
    return cashBalance
  }

  // Create price lookup map
  const priceMap = new Map(teamPrices.map((p) => [p.team_id, p.current_price]))

  // Calculate holdings value
  let holdingsValue = 0
  for (const holding of holdingsResult.data) {
    const currentPrice = priceMap.get(holding.team_id)
    if (currentPrice !== undefined) {
      holdingsValue += holding.quantity * currentPrice
    }
  }

  return cashBalance + holdingsValue
}

export async function snapshotExists(
  userId: string,
  date: Date
): Promise<boolean> {
  const supabase = await createClient()

  const startOfDay = new Date(date)
  startOfDay.setHours(0, 0, 0, 0)

  const endOfDay = new Date(date)
  endOfDay.setHours(23, 59, 59, 999)

  const { count, error } = await supabase
    .from('portfolio_history')
    .select('*', { count: 'exact', head: true })
    .eq('user_id', userId)
    .gte('snapshot_at', startOfDay.toISOString())
    .lte('snapshot_at', endOfDay.toISOString())

  if (error) {
    console.error('[PORTFOLIO_HISTORY] Error checking snapshot:', error)
    return false
  }

  return (count ?? 0) > 0
}

export async function createPortfolioSnapshot(
  snapshot: PortfolioHistoryInsert
): Promise<string | null> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('portfolio_history')
    .insert(snapshot)
    .select('id')
    .single()

  if (error) {
    console.error('[PORTFOLIO_HISTORY] Error creating snapshot:', error)
    return null
  }

  return data.id
}

export async function getLatestSnapshot(
  userId: string
): Promise<PortfolioHistory | null> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('portfolio_history')
    .select('*')
    .eq('user_id', userId)
    .order('snapshot_at', { ascending: false })
    .limit(1)
    .single()

  if (error) {
    if (error.code === 'PGRST116') return null
    console.error('[PORTFOLIO_HISTORY] Error fetching latest snapshot:', error)
    return null
  }

  return data as PortfolioHistory
}

export async function getLatestSnapshots(
  userIds: string[]
): Promise<Map<string, PortfolioHistory>> {
  if (userIds.length === 0) return new Map()

  const supabase = await createClient()

  // Resolved in Postgres (DISTINCT ON) rather than by over-fetching and
  // de-duplicating here. PostgREST caps every response at 1000 rows whatever
  // limit is requested, and the snapshot cron stamps all of a run's rows with
  // the same timestamp — so ordering by snapshot_at and slicing returned an
  // arbitrary subset of users, and the omitted ones read as a $0 portfolio.
  const { data, error } = await supabase.rpc('get_latest_snapshots', {
    p_user_ids: userIds,
  })

  if (error) {
    console.error('[PORTFOLIO_HISTORY] Error fetching latest snapshots:', error)
    return new Map()
  }

  const snapshots = (data ?? []) as PortfolioHistory[]

  return new Map(snapshots.map((snapshot) => [snapshot.user_id, snapshot]))
}

export async function getSnapshotsAtDate(
  userIds: string[],
  beforeDate: Date
): Promise<Map<string, number>> {
  if (userIds.length === 0) return new Map()

  const supabase = await createClient()

  // Same reasoning as getLatestSnapshots: one row per user, resolved in
  // Postgres, so the 1000-row response cap cannot drop users. The old 3-day
  // lookback window is gone too — a user whose most recent snapshot predates
  // the window was previously absent from the map and treated as a $0
  // baseline, which turned their whole portfolio into a period "gain".
  const { data, error } = await supabase.rpc('get_snapshots_at_date', {
    p_user_ids: userIds,
    p_before: beforeDate.toISOString(),
  })

  if (error) {
    console.error(
      '[PORTFOLIO_HISTORY] Error fetching snapshots at date:',
      error
    )
    return new Map()
  }

  const rows = (data ?? []) as { user_id: string; total_value: number }[]

  return new Map(rows.map((row) => [row.user_id, row.total_value]))
}
