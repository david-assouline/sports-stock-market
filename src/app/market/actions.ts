'use server'

import connectDB from '@/lib/db/mongoose'
import TeamModel from '@/lib/db/models/Team'
import TeamPricingModel from '@/lib/db/models/TeamPrices'
import TeamPriceHistoryModel from '@/lib/db/models/TeamPriceHistory'

export interface TeamWithPricing {
  id: string
  fullName: string
  city: string
  teamName: string
  abbreviation: string
  sport: string
  color: string
  currentPrice: number
  priceChange: number
  priceChangePercent: number
  championshipProbability: number
  expectedWins: number
  lastUpdated: Date
  isLocked: boolean
  lockReason?: string
  lockedUntil?: Date
}

export interface PriceHistoryPoint {
  date: string
  price: number
}

/**
 * Fetches all teams with their current pricing data
 */
export async function getTeamsWithPricing(): Promise<TeamWithPricing[]> {
  try {
    await connectDB()

    // Fetch all teams
    const teams = await TeamModel.find({}).lean()

    // Fetch all current pricing
    const teamIds = teams.map((team) => team._id)
    const pricings = await TeamPricingModel.find({
      team_id: { $in: teamIds },
    }).lean()

    // Create a map of team_id to pricing
    const pricingMap = new Map(pricings.map((p) => [p.team_id.toString(), p]))

    // For each team, get the most recent historical price to calculate change
    const teamsWithPricing: TeamWithPricing[] = await Promise.all(
      teams.map(async (team) => {
        const pricing = pricingMap.get(team._id.toString())

        if (!pricing) {
          // No pricing data available
          return {
            id: team._id.toString(),
            fullName: team.full_name,
            city: team.city,
            teamName: team.team_name,
            abbreviation: team.team_abbreviation,
            sport: team.sport,
            color: '',
            currentPrice: 0,
            priceChange: 0,
            priceChangePercent: 0,
            championshipProbability: 0,
            expectedWins: 0,
            lastUpdated: new Date(),
            isLocked: team.isLocked || false,
            lockReason: team.lockReason || undefined,
            lockedUntil: team.lockedUntil || undefined,
          }
        }

        // Get the price from 7 days ago to match the expanded view 7D option
        const sevenDaysAgo = new Date()
        sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7)

        const previousPrice = await TeamPriceHistoryModel.findOne({
          team_id: team._id,
          timestamp: { $lte: sevenDaysAgo },
        })
          .sort({ timestamp: -1 })
          .limit(1)
          .lean()

        const priceChange = previousPrice
          ? pricing.current_price - previousPrice.price
          : 0

        const priceChangePercent = previousPrice
          ? (priceChange / previousPrice.price) * 100
          : 0

        return {
          id: team._id.toString(),
          fullName: team.full_name,
          city: team.city,
          teamName: team.team_name,
          abbreviation: team.team_abbreviation,
          sport: team.sport,
          color: team.color,
          currentPrice: pricing.current_price,
          priceChange,
          priceChangePercent,
          championshipProbability: pricing.championship_win_probability,
          expectedWins: pricing.expected_wins,
          lastUpdated: pricing.last_updated,
          isLocked: team.isLocked || false,
          lockReason: team.lockReason || undefined,
          lockedUntil: team.lockedUntil || undefined,
        }
      })
    )

    // Sort by current price (highest first)
    return teamsWithPricing.sort((a, b) => b.currentPrice - a.currentPrice)
  } catch (error) {
    console.error('[MARKET] Error fetching teams with pricing:', error)
    return []
  }
}

/**
 * Fetches historical price data for a specific team
 * @param teamId - The team's MongoDB ObjectId as string
 * @param days - Number of days of history to fetch (7, 30, or 90)
 */
export async function getTeamPriceHistory(
  teamId: string,
  days: number = 30
): Promise<PriceHistoryPoint[]> {
  try {
    await connectDB()

    // Calculate the cutoff date
    const cutoffDate = new Date()
    cutoffDate.setDate(cutoffDate.getDate() - days)

    // Fetch historical prices for this team
    const history = await TeamPriceHistoryModel.find({
      team_id: teamId,
      timestamp: { $gte: cutoffDate },
    })
      .sort({ timestamp: 1 }) // Oldest to newest
      .lean()

    // Transform to chart format
    return history
      .map((record) => {
        const date = record.timestamp
          ? new Date(record.timestamp).toISOString().split('T')[0]
          : null
        if (!date) return null
        return {
          date,
          price: record.price,
        }
      })
      .filter((item): item is PriceHistoryPoint => item !== null)
  } catch (error) {
    console.error('[MARKET] Error fetching team price history:', error)
    return []
  }
}
