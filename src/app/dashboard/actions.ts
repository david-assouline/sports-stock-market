'use server'

import connectDB from '@/lib/db/mongoose'
import TeamModel from '@/lib/db/models/Team'
import TeamPricingModel from '@/lib/db/models/TeamPrices'
import TeamPriceHistoryModel from '@/lib/db/models/TeamPriceHistory'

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
