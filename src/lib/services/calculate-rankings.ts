import connectDB from '@/lib/db/mongoose'
import UserModel from '@/lib/db/models/User'
import PortfolioHistoryModel from '@/lib/db/models/PortfolioHistory'

// ============================================================================
// RANKING CALCULATION SERVICE
// Calculates user rankings based on portfolio values and updates User documents
// ============================================================================

interface RankingResult {
  success: boolean
  totalRanked: number
  duration: number
  error?: string
}

interface UserRankingData {
  userId: string
  totalValue: number
  totalGainLoss: number
  totalGainLossPercent: number
}

/**
 * Calculate rankings for all users based on their most recent portfolio snapshot
 * Updates User documents with rank, portfolioValue, and related stats
 */
export async function calculateAllRankings(): Promise<RankingResult> {
  const startTime = Date.now()

  try {
    await connectDB()

    console.log('[RANKINGS] Starting ranking calculation...')

    // Get the most recent portfolio snapshot for each user using aggregation
    const latestSnapshots = await PortfolioHistoryModel.aggregate([
      // Sort by userId and snapshotAt (newest first)
      { $sort: { userId: 1, snapshotAt: -1 } },

      // Group by userId and take the first (most recent) snapshot
      {
        $group: {
          _id: '$userId',
          totalValue: { $first: '$totalValue' },
          totalGainLoss: { $first: '$totalGainLoss' },
          totalGainLossPercent: { $first: '$totalGainLossPercent' },
          snapshotAt: { $first: '$snapshotAt' },
        },
      },

      // Sort by totalValue descending for ranking
      { $sort: { totalValue: -1 } },

      // Project fields we need
      {
        $project: {
          _id: 0,
          userId: '$_id',
          totalValue: 1,
          totalGainLoss: 1,
          totalGainLossPercent: 1,
        },
      },
    ])

    if (latestSnapshots.length === 0) {
      console.log('[RANKINGS] No portfolio snapshots found, skipping ranking')
      return {
        success: true,
        totalRanked: 0,
        duration: Date.now() - startTime,
      }
    }

    console.log(
      `[RANKINGS] Found ${latestSnapshots.length} users with portfolio snapshots`
    )

    // Assign ranks (1, 2, 3, etc.)
    // Handle ties by giving same rank to users with same portfolio value
    const rankedUsers: Array<UserRankingData & { rank: number }> = []
    let currentRank = 1

    for (let i = 0; i < latestSnapshots.length; i++) {
      const user = latestSnapshots[i]
      const prevUser = latestSnapshots[i - 1]

      // If portfolio value is same as previous user, use same rank
      // Otherwise, use position (accounting for skipped ranks due to ties)
      if (prevUser && user!.totalValue === prevUser.totalValue) {
        rankedUsers.push({
          ...(user as UserRankingData),
          rank: rankedUsers[rankedUsers.length - 1]!.rank,
        })
      } else {
        rankedUsers.push({ ...(user as UserRankingData), rank: currentRank })
      }

      currentRank++
    }

    // Build bulk update operations for all users
    const bulkOps = rankedUsers.map((user) => ({
      updateOne: {
        filter: { clerkId: user.userId },
        update: {
          $set: {
            rank: user.rank,
          },
        },
      },
    }))

    // Execute bulk update
    const result = await UserModel.bulkWrite(bulkOps)

    const duration = Date.now() - startTime

    console.log(
      `[RANKINGS] Ranked ${result.modifiedCount} users in ${duration}ms`
    )

    return {
      success: true,
      totalRanked: result.modifiedCount,
      duration,
    }
  } catch (error) {
    const duration = Date.now() - startTime
    console.error('[RANKINGS] Error calculating rankings:', error)

    return {
      success: false,
      totalRanked: 0,
      duration,
      error: error instanceof Error ? error.message : 'Unknown error',
    }
  }
}
