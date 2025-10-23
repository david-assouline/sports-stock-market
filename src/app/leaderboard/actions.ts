'use server'

import { auth } from '@clerk/nextjs/server'
import connectDB from '@/lib/db/mongoose'
import UserModel from '@/lib/db/models/User'
import PortfolioHistoryModel from '@/lib/db/models/PortfolioHistory'

// ============================================================================
// LEADERBOARD SERVER ACTIONS
// ============================================================================

export interface LeaderboardEntry {
  rank: number
  clerkId: string
  username: string | null
  portfolioValue: number
  portfolioGainLoss: number
  portfolioGainLossPercent: number
  snapshotAt: Date | null
}

export interface CurrentUserRank {
  rank: number
  portfolioValue: number
  portfolioGainLoss: number
  portfolioGainLossPercent: number
  totalUsers: number
  snapshotAt: Date | null
}

/**
 * Get the top users from the leaderboard
 * Uses pre-calculated rankings from User documents + latest portfolio snapshots
 */
export async function getLeaderboard(
  limit: number = 50
): Promise<LeaderboardEntry[]> {
  try {
    await connectDB()

    // Get top users by rank
    const users = await UserModel.find({
      rank: { $exists: true, $ne: null },
    })
      .sort({ rank: 1 })
      .limit(limit)
      .select('clerkId username rank')
      .lean()

    if (users.length === 0) {
      return []
    }

    // Get latest portfolio snapshots for these users
    const userIds = users.map((u) => u.clerkId)
    const snapshots = await PortfolioHistoryModel.aggregate([
      { $match: { userId: { $in: userIds } } },
      { $sort: { userId: 1, snapshotAt: -1 } },
      {
        $group: {
          _id: '$userId',
          totalValue: { $first: '$totalValue' },
          totalGainLoss: { $first: '$totalGainLoss' },
          totalGainLossPercent: { $first: '$totalGainLossPercent' },
          snapshotAt: { $first: '$snapshotAt' },
        },
      },
    ])

    // Create a map of userId to snapshot data
    const snapshotMap = new Map(
      snapshots.map((s) => [
        s._id as string,
        {
          totalValue: s.totalValue as number,
          totalGainLoss: s.totalGainLoss as number,
          totalGainLossPercent: s.totalGainLossPercent as number,
          snapshotAt: s.snapshotAt as Date,
        },
      ])
    )

    // Combine user data with snapshot data
    return users.map((user) => {
      const snapshot = snapshotMap.get(user.clerkId)
      return {
        rank: user.rank!,
        clerkId: user.clerkId,
        username: user.username ?? null,
        portfolioValue: snapshot?.totalValue ?? 0,
        portfolioGainLoss: snapshot?.totalGainLoss ?? 0,
        portfolioGainLossPercent: snapshot?.totalGainLossPercent ?? 0,
        snapshotAt: snapshot?.snapshotAt ?? null,
      }
    })
  } catch (error) {
    console.error('[LEADERBOARD] Error fetching leaderboard:', error)
    return []
  }
}

/**
 * Get the current authenticated user's ranking
 * Returns null if user is not authenticated or has no ranking yet
 */
export async function getCurrentUserRank(): Promise<CurrentUserRank | null> {
  try {
    await connectDB()

    const { userId } = await auth()
    if (!userId) {
      return null
    }

    const user = await UserModel.findOne({ clerkId: userId })
      .select('rank')
      .lean()

    if (!user || user.rank == null) {
      return null
    }

    // Get user's latest portfolio snapshot
    const snapshot = await PortfolioHistoryModel.findOne({ userId })
      .sort({ snapshotAt: -1 })
      .select('totalValue totalGainLoss totalGainLossPercent snapshotAt')
      .lean()

    // Get total number of ranked users
    const totalUsers = await UserModel.countDocuments({
      rank: { $exists: true, $ne: null },
    })

    return {
      rank: user.rank,
      portfolioValue: snapshot?.totalValue ?? 0,
      portfolioGainLoss: snapshot?.totalGainLoss ?? 0,
      portfolioGainLossPercent: snapshot?.totalGainLossPercent ?? 0,
      totalUsers,
      snapshotAt: snapshot?.snapshotAt ?? null,
    }
  } catch (error) {
    console.error('[LEADERBOARD] Error fetching user rank:', error)
    return null
  }
}
