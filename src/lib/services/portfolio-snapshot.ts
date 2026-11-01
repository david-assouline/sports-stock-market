/**
 * PORTFOLIO SNAPSHOT SERVICE
 *
 * Creates daily snapshots of all user portfolios for historical tracking
 */

import { createClient } from '@supabase/supabase-js'
import type {
  User,
  Holding,
  TeamPrice,
  PortfolioHistoryInsert,
  PortfolioBreakdownItem,
} from '@/lib/supabase/types'

export interface SnapshotResult {
  totalUsers: number
  snapshotted: number
  skipped: number
  errors: string[]
}

/** PostgREST returns at most 1000 rows per request. */
const PAGE_SIZE = 1000

/** Rows per insert. Keeps each request comfortably inside the body limit. */
const INSERT_CHUNK = 500

/**
 * Read an entire table through PostgREST's 1000-row window.
 *
 * Anything that reads a table which can exceed that (users, holdings,
 * portfolio_history) must page, or it silently processes only the first 1000
 * rows. Pages are keyed on id rather than offset: trades delete and insert
 * holdings while the job runs, and an offset page would then skip or repeat
 * rows.
 */
async function fetchAll<T extends { id: string }>(
  page: (
    after: string | null
  ) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>
): Promise<T[]> {
  const rows: T[] = []

  for (let after: string | null = null; ;) {
    const { data, error } = await page(after)

    if (error) throw new Error(error.message)

    rows.push(...(data ?? []))

    const last = data?.at(-1)
    if (!data || data.length < PAGE_SIZE || !last) break
    after = last.id
  }

  return rows
}

/**
 * Create portfolio snapshots for all users
 * Captures current portfolio value, breakdown by team, and unrealized gains/losses
 *
 * Every read is paged and every write is batched. The previous version issued
 * two round trips per user, which overran the cron's 60s budget after roughly
 * 250 users and left the rest of the user base with no snapshot for that day.
 */
export async function createPortfolioSnapshots(): Promise<SnapshotResult> {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  // Service key only: with the anon key RLS hides every user, so the job
  // would "succeed" with nothing written.
  const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY

  if (!supabaseUrl || !supabaseServiceKey) {
    throw new Error(
      'Supabase configuration not found (NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY)'
    )
  }

  const supabase = createClient(supabaseUrl, supabaseServiceKey)

  const result: SnapshotResult = {
    totalUsers: 0,
    snapshotted: 0,
    skipped: 0,
    errors: [],
  }

  try {
    const users = await fetchAll<Pick<User, 'id' | 'balance' | 'deposits'>>(
      (after) => {
        const query = supabase
          .from('users')
          .select('id, balance, deposits')
          .order('id', { ascending: true })
          .limit(PAGE_SIZE)
        return after ? query.gt('id', after) : query
      }
    )

    result.totalUsers = users.length

    // Get all current team prices
    const { data: pricesData, error: pricesError } = await supabase
      .from('team_prices')
      .select('team_id, current_price')

    if (pricesError) {
      throw new Error(`Failed to fetch prices: ${pricesError.message}`)
    }

    const prices = pricesData as Pick<TeamPrice, 'team_id' | 'current_price'>[]
    const priceMap = new Map(prices.map((p) => [p.team_id, p.current_price]))

    // Get all teams for names
    const { data: teamsData } = await supabase
      .from('teams')
      .select('id, full_name')
    const teams = (teamsData || []) as { id: string; full_name: string }[]
    const teamNameMap = new Map(teams.map((t) => [t.id, t.full_name]))

    // Every holding in one paged read, grouped in memory — rather than a query
    // per user.
    const allHoldings = await fetchAll<Holding>((after) => {
      const query = supabase
        .from('holdings')
        .select('*')
        .order('id', { ascending: true })
        .limit(PAGE_SIZE)
      return after ? query.gt('id', after) : query
    })

    const holdingsByUser = new Map<string, Holding[]>()
    for (const holding of allHoldings) {
      const existing = holdingsByUser.get(holding.user_id)
      if (existing) {
        existing.push(holding)
      } else {
        holdingsByUser.set(holding.user_id, [holding])
      }
    }

    const snapshotAt = new Date().toISOString()
    const snapshots: PortfolioHistoryInsert[] = []

    for (const user of users) {
      const holdings = holdingsByUser.get(user.id) ?? []

      // Calculate portfolio value
      let holdingsValue = 0
      const breakdown: PortfolioBreakdownItem[] = []

      for (const holding of holdings) {
        const currentPrice = priceMap.get(holding.team_id) || 0
        const marketValue = holding.quantity * currentPrice
        const gainLoss = marketValue - holding.total_cost

        holdingsValue += marketValue

        breakdown.push({
          team_id: holding.team_id,
          team_name: teamNameMap.get(holding.team_id) || 'Unknown',
          value: marketValue,
          gain_loss: gainLoss,
        })
      }

      const totalValue = user.balance + holdingsValue
      const unrealizedGainLoss = totalValue - user.deposits
      const unrealizedGainLossPercent =
        user.deposits > 0 ? (unrealizedGainLoss / user.deposits) * 100 : 0

      snapshots.push({
        user_id: user.id,
        total_value: totalValue,
        cash_balance: user.balance,
        holdings_value: holdingsValue,
        unrealized_gain_loss: unrealizedGainLoss,
        unrealized_gain_loss_percent: unrealizedGainLossPercent,
        breakdown,
        snapshot_at: snapshotAt,
      })
    }

    // Batched upserts, one row per user per UTC day: a rerun replaces the
    // day's snapshot instead of adding a second one. A failed chunk is reported
    // and the run continues, so one bad row cannot cost every remaining user
    // their snapshot.
    for (let i = 0; i < snapshots.length; i += INSERT_CHUNK) {
      const chunk = snapshots.slice(i, i + INSERT_CHUNK)

      const { error: insertError } = await supabase
        .from('portfolio_history')
        .upsert(chunk, { onConflict: 'user_id,snapshot_day' })

      if (insertError) {
        result.errors.push(
          `Failed to insert snapshots ${i}-${i + chunk.length - 1}: ${insertError.message}`
        )
        result.skipped += chunk.length
      } else {
        result.snapshotted += chunk.length
      }
    }
  } catch (err) {
    result.errors.push(
      `Snapshot failed: ${err instanceof Error ? err.message : 'Unknown error'}`
    )
  }

  return result
}
