'use server'

import { auth } from '@clerk/nextjs/server'
import connectDB from '@/lib/db/mongoose'
import TeamModel from '@/lib/db/models/Team'
import TeamPricingModel from '@/lib/db/models/TeamPrices'
import TeamPriceHistoryModel from '@/lib/db/models/TeamPriceHistory'
import UserModel from '@/lib/db/models/User'
import HoldingModel from '@/lib/db/models/Holding'
import {
  getPortfolioHistory,
  type PortfolioDataPoint,
} from '@/lib/db/repositories/portfolio-history'

export interface TrendingTeam {
  id: string
  name: string
  sport: string
  currentPrice: number
  priceChange: number
  priceChangePercent: number
}

/**
 * Fetches the top 5 teams with the biggest price swings (positive or negative)
 * over the last 7 days
 */
export async function getTrendingTeams(): Promise<TrendingTeam[]> {
  try {
    await connectDB()

    // Calculate the cutoff date (7 days ago)
    const sevenDaysAgo = new Date()
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7)

    // Fetch all teams
    const teams = await TeamModel.find({}).lean()

    // Fetch current pricing for all teams
    const teamIds = teams.map((team) => team._id)
    const pricings = await TeamPricingModel.find({
      team_id: { $in: teamIds },
    }).lean()

    // Create a map of team_id to current pricing
    const pricingMap = new Map(pricings.map((p) => [p.team_id.toString(), p]))

    // Calculate 7-day changes for each team
    const teamsWithChanges = await Promise.all(
      teams.map(async (team) => {
        const currentPricing = pricingMap.get(team._id.toString())

        if (!currentPricing) {
          return null
        }

        // Get price from 7 days ago
        const historicalPrice = await TeamPriceHistoryModel.findOne({
          team_id: team._id,
          timestamp: { $lte: sevenDaysAgo },
        })
          .sort({ timestamp: -1 })
          .limit(1)
          .lean()

        if (!historicalPrice) {
          return null
        }

        const priceChange = currentPricing.current_price - historicalPrice.price
        const priceChangePercent = (priceChange / historicalPrice.price) * 100

        return {
          id: team._id.toString(),
          name: team.full_name,
          sport: team.sport,
          currentPrice: currentPricing.current_price,
          priceChange,
          priceChangePercent,
          absoluteChange: Math.abs(priceChangePercent),
        }
      })
    )

    // Filter out null values and sort by absolute change (biggest swings)
    const validTeams = teamsWithChanges.filter(
      (team): team is NonNullable<typeof team> => team !== null
    )

    // Sort by absolute change and take top 5
    const topTrending = validTeams
      .sort((a, b) => b.absoluteChange - a.absoluteChange)
      .slice(0, 5)
      .map(
        ({
          id,
          name,
          sport,
          currentPrice,
          priceChange,
          priceChangePercent,
        }) => ({
          id,
          name,
          sport,
          currentPrice,
          priceChange,
          priceChangePercent,
        })
      )

    return topTrending
  } catch (error) {
    console.error('[DASHBOARD] Error fetching trending teams:', error)
    return []
  }
}

export interface PortfolioStats {
  totalValue: number // Cash balance + market value of holdings
  cashBalance: number
  holdingsValue: number
  totalGainLoss: number
  totalGainLossPercent: number
  totalCost: number
  holdingsCount: number
  rank: number | null
}

/**
 * Get portfolio statistics for the dashboard
 * Calculates total portfolio value (cash + holdings), gains/losses, etc.
 */
export async function getPortfolioStats(): Promise<PortfolioStats> {
  try {
    await connectDB()

    // Get authenticated user
    const { userId } = await auth()
    if (!userId) {
      return {
        totalValue: 0,
        cashBalance: 0,
        holdingsValue: 0,
        totalGainLoss: 0,
        totalGainLossPercent: 0,
        totalCost: 0,
        holdingsCount: 0,
        rank: null,
      }
    }

    // Get user's cash balance and holdings in parallel
    const [user, holdings] = await Promise.all([
      UserModel.findOne({ clerkId: userId }).lean(),
      HoldingModel.find({ userId }).lean(),
    ])

    const cashBalance = user?.balance ?? 0
    const deposits = user?.deposits ?? 10000
    const rank = user?.rank ?? null

    // If no holdings, return cash balance only
    if (!holdings || holdings.length === 0) {
      const totalGainLoss = cashBalance - deposits
      const totalGainLossPercent = (totalGainLoss / deposits) * 100

      return {
        totalValue: cashBalance,
        cashBalance,
        holdingsValue: 0,
        totalGainLoss,
        totalGainLossPercent,
        totalCost: 0,
        holdingsCount: 0,
        rank,
      }
    }

    // Get team IDs and fetch current prices
    const teamIds = holdings.map((h) => h.teamId)
    const teamPrices = await TeamPricingModel.find({
      team_id: { $in: teamIds },
    }).lean()

    // Create price lookup map
    const priceMap = new Map(
      teamPrices.map((p) => [p.team_id.toString(), p.current_price])
    )

    // Calculate holdings and total cost
    let holdingsValue = 0
    let totalCost = 0

    for (const holding of holdings) {
      const currentPrice = priceMap.get(holding.teamId.toString())
      if (currentPrice !== undefined) {
        holdingsValue += holding.quantity * currentPrice
        totalCost += holding.totalCost
      }
    }

    // Calculate total portfolio value
    const totalValue = cashBalance + holdingsValue

    // Calculate total gain/loss (portfolio value vs deposits)
    const totalGainLoss = totalValue - deposits
    const totalGainLossPercent = (totalGainLoss / deposits) * 100

    return {
      totalValue,
      cashBalance,
      holdingsValue,
      totalGainLoss,
      totalGainLossPercent,
      totalCost,
      holdingsCount: holdings.length,
      rank,
    }
  } catch (error) {
    console.error('[DASHBOARD] Error fetching portfolio stats:', error)
    return {
      totalValue: 0,
      cashBalance: 0,
      holdingsValue: 0,
      totalGainLoss: 0,
      totalGainLossPercent: 0,
      totalCost: 0,
      holdingsCount: 0,
      rank: null,
    }
  }
}

/**
 * Get portfolio chart data for the specified time range
 * Returns historical portfolio value data points for charting
 * @param timeRange - Time range for the chart data
 * @param username - Optional username to view another user's chart data
 */
export async function getPortfolioChartData(
  timeRange: '7d' | '30d' | '90d' | '180d' = '30d',
  username?: string
): Promise<PortfolioDataPoint[]> {
  try {
    await connectDB()

    // Convert time range to days
    const daysMap = {
      '7d': 7,
      '30d': 30,
      '90d': 90,
      '180d': 180,
    }

    const days = daysMap[timeRange]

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

    // Fetch portfolio history
    const data = await getPortfolioHistory(userId, days)

    return data
  } catch (error) {
    console.error('[DASHBOARD] Error fetching portfolio chart data:', error)
    return []
  }
}
