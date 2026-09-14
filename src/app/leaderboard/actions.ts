'use server'

import { createClient } from '@/lib/supabase/server'
import {
  getLatestSnapshots,
  getSnapshotsAtDate,
} from '@/lib/supabase/repositories/portfolio-history'
import { getLatestSnapshot } from '@/lib/supabase/repositories/portfolio-history'

// ============================================================================
// LEADERBOARD SERVER ACTIONS
// ============================================================================

/** PostgREST returns at most 1000 rows per request, whatever limit is asked. */
const USER_PAGE_SIZE = 1000

export interface LeaderboardEntry {
  rank: number
  odbyId: string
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
  userId: string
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
  const supabase = await createClient()

  const days = period === 'week' ? 7 : 30
  const startDate = new Date()
  startDate.setDate(startDate.getDate() - days)

  // Only fetch users who have traded (inactive users won't have period gains).
  // Paged because PostgREST returns at most 1000 rows per request regardless of
  // the limit asked for — a plain .limit(2000) silently truncates the field.
  const allUsers: { id: string; username: string | null; deposits: number }[] =
    []

  for (let offset = 0; ; offset += USER_PAGE_SIZE) {
    const { data: page } = await supabase
      .from('users')
      .select('id, username, deposits')
      .eq('has_completed_first_trade', true)
      .order('id', { ascending: true })
      .range(offset, offset + USER_PAGE_SIZE - 1)

    if (!page?.length) break
    allUsers.push(...page)
    if (page.length < USER_PAGE_SIZE) break
  }

  if (!allUsers || allUsers.length === 0) {
    return []
  }

  const userIds = allUsers.map((u) => u.id)

  // Get start and end snapshots for each user
  const [startMap, latestSnapshots] = await Promise.all([
    getSnapshotsAtDate(userIds, startDate),
    getLatestSnapshots(userIds),
  ])

  // Calculate gains for each user.
  //
  // A user with no snapshot at the start of the period has no baseline to
  // measure against; scoring them from $0 counted their entire portfolio as
  // period gain and floated brand-new accounts to the top of the board. They
  // are excluded until they have a starting point.
  const userGains = allUsers
    .filter((user) => startMap.has(user.id) && latestSnapshots.has(user.id))
    .map((user) => {
      const startValue = startMap.get(user.id) ?? 0
      const endData = latestSnapshots.get(user.id)
      const endValue = endData?.total_value || 0

      const gainLoss = endValue - startValue
      const gainLossPercent = startValue > 0 ? (gainLoss / startValue) * 100 : 0

      return {
        userId: user.id,
        username: user.username,
        portfolioValue: endValue,
        cashBalance: endData?.cash_balance || 0,
        holdingsValue: endData?.holdings_value || 0,
        unrealizedGainLoss: endData?.unrealized_gain_loss || 0,
        unrealizedGainLossPercent: endData?.unrealized_gain_loss_percent || 0,
        gainLoss,
        gainLossPercent,
        snapshotAt: endData?.snapshot_at ? new Date(endData.snapshot_at) : null,
      }
    })
    .filter((u) => u.gainLoss !== 0) // Only include users with gains/losses
    .sort((a, b) => b.gainLoss - a.gainLoss) // Sort by gain/loss descending
    .slice(0, limit)

  // Add ranks
  return userGains.map((user, index) => ({
    rank: index + 1,
    odbyId: user.userId,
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
    const supabase = await createClient()

    // For time-based periods, calculate rankings based on gain/loss during that period
    if (period !== 'all-time') {
      return getTimePeriodLeaderboard(limit, period)
    }

    // All-time ranking uses pre-calculated ranks
    const { data: users, error } = await supabase
      .from('users')
      .select('id, username, rank, deposits')
      .not('rank', 'is', null)
      .order('rank', { ascending: true })
      .limit(limit)

    if (error || !users || users.length === 0) {
      return []
    }

    // Get latest portfolio snapshots for these users
    const userIds = users.map((u) => u.id)
    const snapshotMap = await getLatestSnapshots(userIds)

    // Combine user data with snapshot data
    return users.map((user) => {
      const snapshot = snapshotMap.get(user.id)

      return {
        rank: user.rank!,
        odbyId: user.id,
        username: user.username ?? null,
        portfolioValue: snapshot?.total_value ?? 0,
        cashBalance: snapshot?.cash_balance ?? 0,
        holdingsValue: snapshot?.holdings_value ?? 0,
        unrealizedGainLoss: snapshot?.unrealized_gain_loss ?? 0,
        unrealizedGainLossPercent: snapshot?.unrealized_gain_loss_percent ?? 0,
        snapshotAt: snapshot?.snapshot_at
          ? new Date(snapshot.snapshot_at)
          : null,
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
    const supabase = await createClient()

    const {
      data: { user: authUser },
    } = await supabase.auth.getUser()

    if (!authUser) {
      return null
    }

    // Fetch user and snapshot in parallel
    const [userResult, snapshot] = await Promise.all([
      supabase.from('users').select('rank').eq('id', authUser.id).single(),
      getLatestSnapshot(authUser.id),
    ])

    if (!userResult.data || userResult.data.rank == null) {
      return null
    }

    return {
      rank: userResult.data.rank,
      portfolioValue: snapshot?.total_value ?? 0,
      cashBalance: snapshot?.cash_balance ?? 0,
      holdingsValue: snapshot?.holdings_value ?? 0,
      unrealizedGainLoss: snapshot?.unrealized_gain_loss ?? 0,
      unrealizedGainLossPercent: snapshot?.unrealized_gain_loss_percent ?? 0,
      snapshotAt: snapshot?.snapshot_at ? new Date(snapshot.snapshot_at) : null,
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

    const supabase = await createClient()

    // Search for users with matching username (case-insensitive)
    const { data: users, error } = await supabase
      .from('users')
      .select('id, username, rank')
      .ilike('username', `%${query}%`)
      .not('username', 'is', null)
      .order('rank', { ascending: true, nullsFirst: false })
      .limit(3)

    if (error || !users || users.length === 0) {
      return []
    }

    // Get latest portfolio values for these users
    const userIds = users.map((u) => u.id)
    const snapshotMap = await getLatestSnapshots(userIds)

    // Combine data
    return users.map((user) => ({
      userId: user.id,
      username: user.username!,
      rank: user.rank ?? null,
      portfolioValue: snapshotMap.get(user.id)?.total_value ?? 0,
    }))
  } catch (error) {
    console.error('[LEADERBOARD] Error searching users:', error)
    return []
  }
}
