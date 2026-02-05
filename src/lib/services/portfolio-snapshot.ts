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

/**
 * Create portfolio snapshots for all users
 * Captures current portfolio value, breakdown by team, and unrealized gains/losses
 */
export async function createPortfolioSnapshots(): Promise<SnapshotResult> {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  const supabaseServiceKey =
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY

  if (!supabaseUrl || !supabaseServiceKey) {
    throw new Error('Supabase configuration not found')
  }

  // Use service role key to bypass RLS for cron job access to all users
  const supabase = createClient(supabaseUrl, supabaseServiceKey)

  const result: SnapshotResult = {
    totalUsers: 0,
    snapshotted: 0,
    skipped: 0,
    errors: [],
  }

  try {
    // Get all users
    const { data: usersData, error: usersError } = await supabase
      .from('users')
      .select('id, balance, deposits')

    if (usersError) {
      throw new Error(`Failed to fetch users: ${usersError.message}`)
    }

    const users = usersData as Pick<User, 'id' | 'balance' | 'deposits'>[]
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

    // Process each user
    for (const user of users) {
      try {
        // Get user's holdings
        const { data: holdingsData } = await supabase
          .from('holdings')
          .select('*')
          .eq('user_id', user.id)

        const holdings = (holdingsData || []) as Holding[]

        // Calculate portfolio value
        let holdingsValue = 0
        let totalCost = 0
        const breakdown: PortfolioBreakdownItem[] = []

        for (const holding of holdings) {
          const currentPrice = priceMap.get(holding.team_id) || 0
          const marketValue = holding.quantity * currentPrice
          const gainLoss = marketValue - holding.total_cost

          holdingsValue += marketValue
          totalCost += holding.total_cost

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

        // Create snapshot
        const snapshot: PortfolioHistoryInsert = {
          user_id: user.id,
          total_value: totalValue,
          cash_balance: user.balance,
          holdings_value: holdingsValue,
          unrealized_gain_loss: unrealizedGainLoss,
          unrealized_gain_loss_percent: unrealizedGainLossPercent,
          breakdown,
          snapshot_at: new Date().toISOString(),
        }

        const { error: insertError } = await supabase
          .from('portfolio_history')
          .insert(snapshot)

        if (insertError) {
          result.errors.push(
            `Failed to snapshot user ${user.id}: ${insertError.message}`
          )
          result.skipped++
        } else {
          result.snapshotted++
        }
      } catch (err) {
        result.errors.push(
          `Error processing user ${user.id}: ${err instanceof Error ? err.message : 'Unknown'}`
        )
        result.skipped++
      }
    }
  } catch (err) {
    result.errors.push(
      `Snapshot failed: ${err instanceof Error ? err.message : 'Unknown error'}`
    )
  }

  return result
}
