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

  // Fetch recent snapshots only (last 14 days) to avoid hitting row limits.
  // Daily cron ensures every active user has at least 1 snapshot per day.
  // Limit to userIds.length * 7 rows to guarantee coverage even if cron
  // missed a day or two.
  const cutoff = new Date()
  cutoff.setDate(cutoff.getDate() - 14)

  const { data, error } = await supabase
    .from('portfolio_history')
    .select('*')
    .in('user_id', userIds)
    .gte('snapshot_at', cutoff.toISOString())
    .order('snapshot_at', { ascending: false })
    .limit(userIds.length * 7)

  if (error) {
    console.error('[PORTFOLIO_HISTORY] Error fetching latest snapshots:', error)
    return new Map()
  }

  const snapshots = data as PortfolioHistory[]

  // Group by user_id and take the first (most recent) for each
  const snapshotMap = new Map<string, PortfolioHistory>()
  for (const snapshot of snapshots) {
    if (!snapshotMap.has(snapshot.user_id)) {
      snapshotMap.set(snapshot.user_id, snapshot)
    }
  }

  return snapshotMap
}

export async function getSnapshotsAtDate(
  userIds: string[],
  beforeDate: Date
): Promise<Map<string, number>> {
  if (userIds.length === 0) return new Map()

  const supabase = await createClient()

  // Look back 3 days before the target date to find the closest snapshot.
  // Limits rows to userIds.length * 5 to avoid unbounded fetches.
  const lookbackStart = new Date(beforeDate)
  lookbackStart.setDate(lookbackStart.getDate() - 3)

  const { data, error } = await supabase
    .from('portfolio_history')
    .select('user_id, total_value')
    .in('user_id', userIds)
    .lte('snapshot_at', beforeDate.toISOString())
    .gte('snapshot_at', lookbackStart.toISOString())
    .order('snapshot_at', { ascending: false })
    .limit(userIds.length * 5)

  if (error) {
    console.error(
      '[PORTFOLIO_HISTORY] Error fetching snapshots at date:',
      error
    )
    return new Map()
  }

  // Group by user_id and take the first (most recent before date) for each
  const valueMap = new Map<string, number>()
  for (const snapshot of data) {
    if (!valueMap.has(snapshot.user_id)) {
      valueMap.set(snapshot.user_id, snapshot.total_value)
    }
  }

  return valueMap
}
