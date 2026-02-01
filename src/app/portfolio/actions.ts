'use server'

import { createClient } from '@/lib/supabase/server'
import { getUserByUsername } from '@/lib/supabase/repositories/user'
import type {
  Holding,
  Team,
  TeamPrice,
  Transaction,
  User,
} from '@/lib/supabase/types'

// ============================================================================
// SERIALIZED TYPES - Safe for client components
// ============================================================================

export interface SerializedPortfolioHolding {
  id: string
  userId: string
  teamId: string
  teamName: string
  teamAbbreviation: string
  teamColor: string
  sport: string
  quantity: number
  averageCost: number
  totalCost: number
  currentPrice: number
  marketValue: number
  gainLoss: number
  gainLossPercent: number
  firstPurchasedAt: string
  lastUpdatedAt: string
}

export interface SerializedPortfolioTransaction {
  id: string
  userId: string
  type: string
  teamId?: string
  teamName?: string
  teamAbbreviation?: string
  teamColor?: string
  sport?: string
  quantity?: number
  pricePerShare?: number
  amount: number
  balanceAfter: number
  fee: number
  description?: string
  status: string
  createdAt: string
}

export interface PortfolioSummary {
  totalMarketValue: number
  totalBookCost: number
  totalGainLoss: number
  totalGainLossPercent: number
  holdingsCount: number
  cashBalance: number
  totalPortfolioValue: number
}

// ============================================================================
// SERVER ACTIONS
// ============================================================================

/**
 * Get user's portfolio holdings with current prices and team details
 * Returns holdings sorted by market value (largest positions first)
 * @param username - Optional username to view another user's portfolio
 */
export async function getPortfolioHoldings(username?: string): Promise<{
  holdings: SerializedPortfolioHolding[]
  summary: PortfolioSummary
}> {
  try {
    const supabase = await createClient()

    let userId: string

    if (username) {
      // Look up user by username
      const user = await getUserByUsername(username)
      if (!user) {
        return {
          holdings: [],
          summary: {
            totalMarketValue: 0,
            totalBookCost: 0,
            totalGainLoss: 0,
            totalGainLossPercent: 0,
            holdingsCount: 0,
            cashBalance: 0,
            totalPortfolioValue: 0,
          },
        }
      }
      userId = user.id
    } else {
      // Get authenticated user
      const {
        data: { user: authUser },
      } = await supabase.auth.getUser()

      if (!authUser) {
        return {
          holdings: [],
          summary: {
            totalMarketValue: 0,
            totalBookCost: 0,
            totalGainLoss: 0,
            totalGainLossPercent: 0,
            holdingsCount: 0,
            cashBalance: 0,
            totalPortfolioValue: 0,
          },
        }
      }
      userId = authUser.id
    }

    // Get user data and holdings in parallel
    const [userResult, holdingsResult] = await Promise.all([
      supabase.from('users').select('balance').eq('id', userId).single(),
      supabase.from('holdings').select('*').eq('user_id', userId),
    ])

    const userData = userResult.data as Pick<User, 'balance'> | null
    const cashBalance = userData?.balance ?? 0
    const holdings = (holdingsResult.data || []) as Holding[]

    if (holdings.length === 0) {
      return {
        holdings: [],
        summary: {
          totalMarketValue: 0,
          totalBookCost: 0,
          totalGainLoss: 0,
          totalGainLossPercent: 0,
          holdingsCount: 0,
          cashBalance,
          totalPortfolioValue: cashBalance,
        },
      }
    }

    // Get team IDs
    const teamIds = holdings.map((h) => h.team_id)

    // Fetch team details and current prices in parallel
    const [teamsResult, teamPricesResult] = await Promise.all([
      supabase.from('teams').select('*').in('id', teamIds),
      supabase
        .from('team_prices')
        .select('team_id, current_price')
        .in('team_id', teamIds),
    ])

    const teams = (teamsResult.data || []) as Team[]
    const teamPrices = (teamPricesResult.data || []) as Pick<
      TeamPrice,
      'team_id' | 'current_price'
    >[]

    // Create lookup maps
    const teamMap = new Map(teams.map((t) => [t.id, t]))
    const priceMap = new Map(
      teamPrices.map((p) => [p.team_id, p.current_price])
    )

    // Build portfolio holdings with calculations
    const portfolioHoldings: SerializedPortfolioHolding[] = holdings
      .map((holding) => {
        const team = teamMap.get(holding.team_id)
        const currentPrice = priceMap.get(holding.team_id)

        if (!team || currentPrice === undefined) {
          return null
        }

        const marketValue = holding.quantity * currentPrice
        const gainLoss = marketValue - holding.total_cost
        const gainLossPercent =
          holding.total_cost > 0 ? (gainLoss / holding.total_cost) * 100 : 0

        return {
          id: holding.id,
          userId: holding.user_id,
          teamId: holding.team_id,
          teamName: team.full_name,
          teamAbbreviation: team.team_abbreviation,
          teamColor: team.color,
          sport: holding.sport,
          quantity: holding.quantity,
          averageCost: holding.average_cost,
          totalCost: holding.total_cost,
          currentPrice,
          marketValue,
          gainLoss,
          gainLossPercent,
          firstPurchasedAt: holding.first_purchased_at,
          lastUpdatedAt: holding.last_updated_at,
        }
      })
      .filter((h) => h !== null) as SerializedPortfolioHolding[]

    // Sort by market value descending
    portfolioHoldings.sort((a, b) => b.marketValue - a.marketValue)

    // Calculate portfolio summary
    const totalMarketValue = portfolioHoldings.reduce(
      (sum, h) => sum + h.marketValue,
      0
    )
    const totalBookCost = portfolioHoldings.reduce(
      (sum, h) => sum + h.totalCost,
      0
    )
    const totalGainLoss = portfolioHoldings.reduce(
      (sum, h) => sum + h.gainLoss,
      0
    )

    const summary: PortfolioSummary = {
      totalMarketValue,
      totalBookCost,
      totalGainLoss,
      totalGainLossPercent:
        totalBookCost > 0 ? (totalGainLoss / totalBookCost) * 100 : 0,
      holdingsCount: portfolioHoldings.length,
      cashBalance,
      totalPortfolioValue: totalMarketValue + cashBalance,
    }

    return {
      holdings: portfolioHoldings,
      summary,
    }
  } catch (error) {
    console.error('[PORTFOLIO] Get holdings failed:', error)
    return {
      holdings: [],
      summary: {
        totalMarketValue: 0,
        totalBookCost: 0,
        totalGainLoss: 0,
        totalGainLossPercent: 0,
        holdingsCount: 0,
        cashBalance: 0,
        totalPortfolioValue: 0,
      },
    }
  }
}

/**
 * Get user's transaction history
 * Returns transactions sorted by date (newest first)
 * @param limit - Maximum number of transactions to return (default: 50)
 * @param username - Optional username to view another user's transactions
 */
export async function getPortfolioTransactions(
  limit: number = 50,
  username?: string
): Promise<SerializedPortfolioTransaction[]> {
  try {
    const supabase = await createClient()

    let userId: string

    if (username) {
      // Look up user by username
      const user = await getUserByUsername(username)
      if (!user) {
        return []
      }
      userId = user.id
    } else {
      // Get authenticated user
      const {
        data: { user: authUser },
      } = await supabase.auth.getUser()

      if (!authUser) {
        return []
      }
      userId = authUser.id
    }

    // Get transactions
    const { data: transactionsData, error } = await supabase
      .from('transactions')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(limit)

    if (error || !transactionsData) {
      console.error('[PORTFOLIO] Error fetching transactions:', error)
      return []
    }

    const transactions = transactionsData as Transaction[]

    if (transactions.length === 0) {
      return []
    }

    // Get unique team IDs (filter out transactions without teamId)
    const teamIds = transactions
      .filter((t) => t.team_id)
      .map((t) => t.team_id!)
      .filter((id, index, self) => self.indexOf(id) === index) // Unique

    // Fetch team details if we have team IDs
    const { data: teamsData } =
      teamIds.length > 0
        ? await supabase.from('teams').select('*').in('id', teamIds)
        : { data: [] }

    const teams = (teamsData || []) as Team[]

    // Create team lookup map
    const teamMap = new Map(teams.map((t) => [t.id, t]))

    // Serialize transactions
    const serializedTransactions: SerializedPortfolioTransaction[] =
      transactions.map((txn) => {
        const team = txn.team_id ? teamMap.get(txn.team_id) : undefined

        return {
          id: txn.id,
          userId: txn.user_id,
          type: txn.type,
          teamId: txn.team_id || undefined,
          teamName: team?.full_name,
          teamAbbreviation: team?.team_abbreviation,
          teamColor: team?.color,
          sport: team?.sport,
          quantity: txn.quantity ?? undefined,
          pricePerShare: txn.price_per_share ?? undefined,
          amount: txn.amount,
          balanceAfter: txn.balance_after,
          fee: txn.fee,
          description: txn.description ?? undefined,
          status: txn.status,
          createdAt: txn.created_at,
        }
      })

    return serializedTransactions
  } catch (error) {
    console.error('[PORTFOLIO] Get transactions failed:', error)
    return []
  }
}
