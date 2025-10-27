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
  cashBalance: number
  holdingsValue: number
  unrealizedGainLoss: number
  unrealizedGainLossPercent: number
  snapshotAt: Date | null
}

export interface CurrentUserRank {
  rank: number
  portfolioValue: number
  cashBalance: number
  holdingsValue: number
  unrealizedGainLoss: number
  unrealizedGainLossPercent: number
  snapshotAt: Date | null
}

export type TimePeriod = 'all-time' | 'month' | 'week'

export interface UserSearchResult {
  clerkId: string
  username: string
  rank: number | null
  portfolioValue: number
}

/**
 * Get leaderboard for a specific time period (week or month)
 * Ranks users by gain/loss during that period
 */
async function getTimePeriodLeaderboard(
  limit: number,
  period: 'week' | 'month'
): Promise<LeaderboardEntry[]> {
  const days = period === 'week' ? 7 : 30
  const startDate = new Date()
  startDate.setDate(startDate.getDate() - days)

  // Get all users with portfolio snapshots
  const allUsers = await UserModel.find({})
    .select('clerkId username deposits')
    .lean()

  if (allUsers.length === 0) {
    return []
  }

  const userIds = allUsers.map((u) => u.clerkId)

  // Get start and end snapshots for each user
  const startSnapshots = await PortfolioHistoryModel.aggregate([
    { $match: { userId: { $in: userIds }, snapshotAt: { $lte: startDate } } },
    { $sort: { userId: 1, snapshotAt: -1 } },
    {
      $group: {
        _id: '$userId',
        totalValue: { $first: '$totalValue' },
      },
    },
  ])

  const endSnapshots = await PortfolioHistoryModel.aggregate([
    { $match: { userId: { $in: userIds } } },
    { $sort: { userId: 1, snapshotAt: -1 } },
    {
      $group: {
        _id: '$userId',
        totalValue: { $first: '$totalValue' },
        cashBalance: { $first: '$cashBalance' },
        holdingsValue: { $first: '$holdingsValue' },
        unrealizedGainLoss: { $first: '$unrealizedGainLoss' },
        unrealizedGainLossPercent: { $first: '$unrealizedGainLossPercent' },
        snapshotAt: { $first: '$snapshotAt' },
      },
    },
  ])

  // Create maps
  const startMap = new Map(
    startSnapshots.map((s) => [s._id as string, s.totalValue as number])
  )
  const endMap = new Map(
    endSnapshots.map((s) => [
      s._id as string,
      {
        totalValue: s.totalValue as number,
        cashBalance: s.cashBalance as number,
        holdingsValue: s.holdingsValue as number,
        unrealizedGainLoss: s.unrealizedGainLoss as number,
        unrealizedGainLossPercent: s.unrealizedGainLossPercent as number,
        snapshotAt: s.snapshotAt as Date,
      },
    ])
  )

  // Calculate gains for each user
  const userGains = allUsers
    .map((user) => {
      const startValue = startMap.get(user.clerkId) || 0
      const endData = endMap.get(user.clerkId)
      const endValue = endData?.totalValue || 0

      const gainLoss = endValue - startValue
      const gainLossPercent = startValue > 0 ? (gainLoss / startValue) * 100 : 0

      return {
        clerkId: user.clerkId,
        username: user.username,
        portfolioValue: endValue,
        cashBalance: endData?.cashBalance || 0,
        holdingsValue: endData?.holdingsValue || 0,
        unrealizedGainLoss: endData?.unrealizedGainLoss || 0,
        unrealizedGainLossPercent: endData?.unrealizedGainLossPercent || 0,
        gainLoss,
        gainLossPercent,
        snapshotAt: endData?.snapshotAt || null,
      }
    })
    .filter((u) => u.gainLoss !== 0) // Only include users with gains/losses
    .sort((a, b) => b.gainLoss - a.gainLoss) // Sort by gain/loss descending
    .slice(0, limit)

  // Add ranks
  return userGains.map((user, index) => ({
    rank: index + 1,
    clerkId: user.clerkId,
    username: user.username ?? null,
    portfolioValue: user.portfolioValue,
    cashBalance: user.cashBalance,
    holdingsValue: user.holdingsValue,
    unrealizedGainLoss: user.unrealizedGainLoss,
    unrealizedGainLossPercent: user.unrealizedGainLossPercent,
    snapshotAt: user.snapshotAt,
  }))
}

/**
 * Get the top users from the leaderboard
 * Uses pre-calculated rankings from User documents + latest portfolio snapshots
 */
export async function getLeaderboard(
  limit: number = 50,
  period: TimePeriod = 'all-time'
): Promise<LeaderboardEntry[]> {
  try {
    await connectDB()

    // For time-based periods, calculate rankings based on gain/loss during that period
    if (period !== 'all-time') {
      return getTimePeriodLeaderboard(limit, period)
    }

    // All-time ranking uses pre-calculated ranks
    const users = await UserModel.find({
      rank: { $exists: true, $ne: null },
    })
      .sort({ rank: 1 })
      .limit(limit)
      .select('clerkId username rank deposits')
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
          cashBalance: { $first: '$cashBalance' },
          holdingsValue: { $first: '$holdingsValue' },
          unrealizedGainLoss: { $first: '$unrealizedGainLoss' },
          unrealizedGainLossPercent: { $first: '$unrealizedGainLossPercent' },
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
          cashBalance: s.cashBalance as number,
          holdingsValue: s.holdingsValue as number,
          unrealizedGainLoss: s.unrealizedGainLoss as number,
          unrealizedGainLossPercent: s.unrealizedGainLossPercent as number,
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
        cashBalance: snapshot?.cashBalance ?? 0,
        holdingsValue: snapshot?.holdingsValue ?? 0,
        unrealizedGainLoss: snapshot?.unrealizedGainLoss ?? 0,
        unrealizedGainLossPercent: snapshot?.unrealizedGainLossPercent ?? 0,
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

    // Fetch user and snapshot in parallel
    const [user, snapshot] = await Promise.all([
      UserModel.findOne({ clerkId: userId }).select('rank').lean(),
      PortfolioHistoryModel.findOne({ userId })
        .sort({ snapshotAt: -1 })
        .select(
          'totalValue cashBalance holdingsValue unrealizedGainLoss unrealizedGainLossPercent snapshotAt'
        )
        .lean(),
    ])

    if (!user || user.rank == null) {
      return null
    }

    return {
      rank: user.rank,
      portfolioValue: snapshot?.totalValue ?? 0,
      cashBalance: snapshot?.cashBalance ?? 0,
      holdingsValue: snapshot?.holdingsValue ?? 0,
      unrealizedGainLoss: snapshot?.unrealizedGainLoss ?? 0,
      unrealizedGainLossPercent: snapshot?.unrealizedGainLossPercent ?? 0,
      snapshotAt: snapshot?.snapshotAt ?? null,
    }
  } catch (error) {
    console.error('[LEADERBOARD] Error fetching user rank:', error)
    return null
  }
}

/**
 * Search for users by username (autocomplete)
 * Returns up to 3 matching users with their rank and portfolio value
 */
export async function searchUsersByUsername(
  query: string
): Promise<UserSearchResult[]> {
  try {
    // Require at least 3 characters
    if (query.length < 3) {
      return []
    }

    await connectDB()

    // Search for users with matching username (case-insensitive)
    const users = await UserModel.find({
      username: { $regex: query, $options: 'i', $ne: null },
    })
      .select('clerkId username rank')
      .sort({ rank: 1 }) // Sort by rank (best first)
      .limit(3)
      .lean()

    if (users.length === 0) {
      return []
    }

    // Get latest portfolio values for these users
    const userIds = users.map((u) => u.clerkId)
    const snapshots = await PortfolioHistoryModel.aggregate([
      { $match: { userId: { $in: userIds } } },
      { $sort: { userId: 1, snapshotAt: -1 } },
      {
        $group: {
          _id: '$userId',
          totalValue: { $first: '$totalValue' },
        },
      },
    ])

    // Create map of userId to portfolio value
    const portfolioMap = new Map(
      snapshots.map((s) => [s._id as string, s.totalValue as number])
    )

    // Combine data
    return users.map((user) => ({
      clerkId: user.clerkId,
      username: user.username!,
      rank: user.rank ?? null,
      portfolioValue: portfolioMap.get(user.clerkId) ?? 0,
    }))
  } catch (error) {
    console.error('[LEADERBOARD] Error searching users:', error)
    return []
  }
}
