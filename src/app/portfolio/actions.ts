'use server'

import { auth } from '@clerk/nextjs/server'
import connectDB from '@/lib/db/mongoose'
import HoldingModel from '@/lib/db/models/Holding'
import TransactionModel from '@/lib/db/models/Transaction'
import DividendModel from '@/lib/db/models/Dividend'
import TeamModel from '@/lib/db/models/Team'
import TeamPricesModel from '@/lib/db/models/TeamPrices'
import UserModel from '@/lib/db/models/User'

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
  lifetimeDividends: number
}

export interface SerializedDividend {
  id: string
  userId: string
  teamId: string
  teamName: string
  teamAbbreviation: string
  teamColor: string
  sport: string
  sharesHeld: number
  dividendPerShare: number
  totalAmount: number
  gameDetails: {
    homeTeam: string
    awayTeam: string
    homeScore: number
    awayScore: number
    gameDate: string
    week?: number
    seasonYear?: number
  }
  processedAt: string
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
    await connectDB()

    let userId: string

    if (username) {
      // Look up user by username
      const user = await UserModel.findOne({ username }).lean()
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
            lifetimeDividends: 0,
          },
        }
      }
      userId = user.clerkId
    } else {
      // Get authenticated user
      const authResult = await auth()
      if (!authResult.userId) {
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
            lifetimeDividends: 0,
          },
        }
      }
      userId = authResult.userId
    }

    // Get user data and holdings in parallel
    const [user, holdings] = await Promise.all([
      UserModel.findOne({ clerkId: userId }).lean(),
      HoldingModel.find({ userId }).lean(),
    ])

    const cashBalance = user?.balance ?? 0

    // Get total dividends
    const dividendStats = await DividendModel.aggregate([
      {
        $match: {
          userId,
          status: 'COMPLETED',
        },
      },
      {
        $group: {
          _id: null,
          totalDividends: { $sum: '$totalAmount' },
        },
      },
    ])

    const lifetimeDividends =
      dividendStats.length > 0 ? dividendStats[0].totalDividends : 0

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
          lifetimeDividends,
        },
      }
    }

    // Get team IDs
    const teamIds = holdings.map((h) => h.teamId)

    // Fetch team details and current prices in parallel
    const [teams, teamPrices] = await Promise.all([
      TeamModel.find({ _id: { $in: teamIds } }).lean(),
      TeamPricesModel.find({ team_id: { $in: teamIds } }).lean(),
    ])

    // Create lookup maps
    const teamMap = new Map(teams.map((t) => [t._id!.toString(), t]))
    const priceMap = new Map(
      teamPrices.map((p) => [p.team_id.toString(), p.current_price])
    )

    // Build portfolio holdings with calculations
    const portfolioHoldings: SerializedPortfolioHolding[] = holdings
      .map((holding) => {
        const teamIdStr = holding.teamId.toString()
        const team = teamMap.get(teamIdStr)
        const currentPrice = priceMap.get(teamIdStr)

        if (!team || currentPrice === undefined) {
          return null
        }

        const marketValue = holding.quantity * currentPrice
        const gainLoss = marketValue - holding.totalCost
        const gainLossPercent =
          holding.totalCost > 0 ? (gainLoss / holding.totalCost) * 100 : 0

        return {
          id: holding._id?.toString() ?? '',
          userId: holding.userId,
          teamId: teamIdStr,
          teamName: team.full_name,
          teamAbbreviation: team.team_abbreviation,
          teamColor: team.color,
          sport: holding.sport,
          quantity: holding.quantity,
          averageCost: holding.averageCost,
          totalCost: holding.totalCost,
          currentPrice,
          marketValue,
          gainLoss,
          gainLossPercent,
          firstPurchasedAt:
            holding.firstPurchasedAt?.toISOString() ?? new Date().toISOString(),
          lastUpdatedAt:
            holding.lastUpdatedAt?.toISOString() ?? new Date().toISOString(),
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
      lifetimeDividends,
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
        lifetimeDividends: 0,
      },
    }
  }
}

/**
 * Get user's dividend history
 * Returns dividends sorted by date (newest first)
 * @param limit - Maximum number of dividends to return (default: 100)
 * @param username - Optional username to view another user's dividends
 */
export async function getPortfolioDividends(
  limit: number = 100,
  username?: string
): Promise<SerializedDividend[]> {
  try {
    await connectDB()

    let userId: string

    if (username) {
      // Look up user by username
      const user = await UserModel.findOne({ username }).lean()
      if (!user) {
        return []
      }
      userId = user.clerkId
    } else {
      // Get authenticated user
      const authResult = await auth()
      if (!authResult.userId) {
        return []
      }
      userId = authResult.userId
    }

    // Get dividends
    const dividends = await DividendModel.find({
      userId,
      status: 'COMPLETED',
    })
      .sort({ processedAt: -1 }) // Newest first
      .limit(limit)
      .lean()

    if (dividends.length === 0) {
      return []
    }

    // Get unique team IDs
    const teamIds = dividends
      .map((d) => d.teamId)
      .filter((id, index, self) => self.indexOf(id) === index) // Unique

    // Fetch team details
    const teams = await TeamModel.find({ _id: { $in: teamIds } }).lean()

    // Create team lookup map
    const teamMap = new Map(teams.map((t) => [t._id!.toString(), t]))

    // Serialize dividends
    const serializedDividends: SerializedDividend[] = dividends.map((div) => {
      const teamIdStr = div.teamId.toString()
      const team = teamMap.get(teamIdStr)

      return {
        id: div._id?.toString() ?? '',
        userId: div.userId,
        teamId: teamIdStr,
        teamName: team?.full_name ?? div.teamName,
        teamAbbreviation: team?.team_abbreviation ?? '',
        teamColor: team?.color ?? '',
        sport: team?.sport ?? 'NFL',
        sharesHeld: div.sharesHeld,
        dividendPerShare: div.dividendPerShare,
        totalAmount: div.totalAmount,
        gameDetails: {
          homeTeam: div.gameDetails?.homeTeam ?? '',
          awayTeam: div.gameDetails?.awayTeam ?? '',
          homeScore: div.gameDetails?.homeScore ?? 0,
          awayScore: div.gameDetails?.awayScore ?? 0,
          gameDate:
            div.gameDetails?.gameDate?.toISOString() ??
            new Date().toISOString(),
          week: div.gameDetails?.week ?? undefined,
          seasonYear: div.gameDetails?.seasonYear ?? undefined,
        },
        processedAt: div.processedAt?.toISOString() ?? new Date().toISOString(),
      }
    })

    return serializedDividends
  } catch (error) {
    console.error('[PORTFOLIO] Get dividends failed:', error)
    return []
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
    await connectDB()

    let userId: string

    if (username) {
      // Look up user by username
      const user = await UserModel.findOne({ username }).lean()
      if (!user) {
        return []
      }
      userId = user.clerkId
    } else {
      // Get authenticated user
      const authResult = await auth()
      if (!authResult.userId) {
        return []
      }
      userId = authResult.userId
    }

    // Get transactions
    const transactions = await TransactionModel.find({ userId })
      .sort({ createdAt: -1 }) // Newest first
      .limit(limit)
      .lean()

    if (transactions.length === 0) {
      return []
    }

    // Get unique team IDs (filter out transactions without teamId)
    const teamIds = transactions
      .filter((t) => t.teamId)
      .map((t) => t.teamId!)
      .filter((id, index, self) => self.indexOf(id) === index) // Unique

    // Fetch team details if we have team IDs
    const teams =
      teamIds.length > 0
        ? await TeamModel.find({ _id: { $in: teamIds } }).lean()
        : []

    // Create team lookup map
    const teamMap = new Map(teams.map((t) => [t._id!.toString(), t]))

    // Serialize transactions
    const serializedTransactions: SerializedPortfolioTransaction[] =
      transactions.map((txn) => {
        const teamIdStr = txn.teamId?.toString()
        const team = teamIdStr ? teamMap.get(teamIdStr) : undefined

        return {
          id: txn._id?.toString() ?? '',
          userId: txn.userId,
          type: txn.type,
          teamId: teamIdStr,
          teamName: team?.full_name,
          teamAbbreviation: team?.team_abbreviation,
          teamColor: team?.color,
          sport: team?.sport,
          quantity: txn.quantity ?? undefined,
          pricePerShare: txn.pricePerShare ?? undefined,
          amount: txn.amount,
          balanceAfter: txn.balanceAfter,
          fee: txn.fee,
          description: txn.description ?? undefined,
          status: txn.status,
          createdAt: txn.createdAt?.toISOString() ?? new Date().toISOString(),
        }
      })

    return serializedTransactions
  } catch (error) {
    console.error('[PORTFOLIO] Get transactions failed:', error)
    return []
  }
}
