import { auth } from '@clerk/nextjs/server'
import connectDB from '@/lib/db/mongoose'
import PortfolioHistoryModel from '@/lib/db/models/PortfolioHistory'
import UserModel from '@/lib/db/models/User'
import HoldingModel from '@/lib/db/models/Holding'
import TeamPricingModel from '@/lib/db/models/TeamPrices'

export interface PortfolioDataPoint {
  date: string
  value: number
}

/**
 * Calculate current real-time portfolio value for a user
 */
async function getCurrentPortfolioValue(userId: string): Promise<number> {
  // Get user's cash balance and holdings in parallel
  const [user, holdings] = await Promise.all([
    UserModel.findOne({ clerkId: userId }).lean(),
    HoldingModel.find({ userId }).lean(),
  ])

  const cashBalance = user?.balance ?? 0

  // If no holdings, return cash balance only
  if (!holdings || holdings.length === 0) {
    return cashBalance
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

  // Calculate holdings value
  let holdingsValue = 0
  for (const holding of holdings) {
    const currentPrice = priceMap.get(holding.teamId.toString())
    if (currentPrice !== undefined) {
      holdingsValue += holding.quantity * currentPrice
    }
  }

  // Return total portfolio value
  return cashBalance + holdingsValue
}

/**
 * Get portfolio history for a user within the specified number of days
 * Returns data points for charting portfolio value over time
 * Includes a live data point for today with the current real-time portfolio value
 */
export async function getPortfolioHistory(
  userId: string,
  days: number
): Promise<PortfolioDataPoint[]> {
  await connectDB()

  // Calculate the cutoff date
  const cutoffDate = new Date()
  cutoffDate.setDate(cutoffDate.getDate() - days)

  // Query portfolio snapshots within the date range
  const snapshots = await PortfolioHistoryModel.find({
    userId,
    snapshotAt: { $gte: cutoffDate },
  })
    .sort({ snapshotAt: 1 }) // Ascending order for chronological display
    .select('totalValue snapshotAt')
    .lean()

  // Transform to chart data format
  const historicalData = snapshots.map((snapshot) => ({
    date: snapshot.snapshotAt.toISOString().split('T')[0] ?? '', // YYYY-MM-DD format
    value: snapshot.totalValue,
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

/**
 * Get portfolio history for the current authenticated user
 */
export async function getAuthUserPortfolioHistory(
  days: number
): Promise<PortfolioDataPoint[]> {
  const { userId } = await auth()

  if (!userId) {
    return []
  }

  return getPortfolioHistory(userId, days)
}
