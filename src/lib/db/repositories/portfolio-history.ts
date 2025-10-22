import { auth } from '@clerk/nextjs/server'
import connectDB from '@/lib/db/mongoose'
import PortfolioHistoryModel from '@/lib/db/models/PortfolioHistory'

export interface PortfolioDataPoint {
  date: string
  value: number
}

/**
 * Get portfolio history for a user within the specified number of days
 * Returns data points for charting portfolio value over time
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
  return snapshots.map((snapshot) => ({
    date: snapshot.snapshotAt.toISOString().split('T')[0] ?? '', // YYYY-MM-DD format
    value: snapshot.totalValue,
  }))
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
