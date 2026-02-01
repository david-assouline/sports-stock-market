/**
 * RANKINGS CALCULATION SERVICE
 *
 * Calculates user rankings based on portfolio value
 */

import { createClient } from '@supabase/supabase-js'
import type { User, PortfolioHistory } from '@/lib/supabase/types'

export interface RankingsResult {
  totalUsers: number
  ranked: number
  errors: string[]
}

/**
 * Calculate and update rankings for all users
 * Rankings are based on the latest portfolio snapshot total value
 */
export async function calculateRankings(): Promise<RankingsResult> {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  const supabaseServiceKey =
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY

  if (!supabaseUrl || !supabaseServiceKey) {
    throw new Error('Supabase configuration not found')
  }

  const supabase = createClient(supabaseUrl, supabaseServiceKey)

  const result: RankingsResult = {
    totalUsers: 0,
    ranked: 0,
    errors: [],
  }

  try {
    // Get all users
    const { data: usersData, error: usersError } = await supabase
      .from('users')
      .select('id')

    if (usersError) {
      throw new Error(`Failed to fetch users: ${usersError.message}`)
    }

    const users = usersData as Pick<User, 'id'>[]
    result.totalUsers = users.length

    // Get latest snapshot for each user
    const userValues: { userId: string; totalValue: number }[] = []

    for (const user of users) {
      const { data: snapshotData } = await supabase
        .from('portfolio_history')
        .select('total_value')
        .eq('user_id', user.id)
        .order('snapshot_at', { ascending: false })
        .limit(1)
        .single()

      const snapshot = snapshotData as Pick<
        PortfolioHistory,
        'total_value'
      > | null

      if (snapshot) {
        userValues.push({
          userId: user.id,
          totalValue: snapshot.total_value,
        })
      }
    }

    // Sort by total value descending
    userValues.sort((a, b) => b.totalValue - a.totalValue)

    // Update ranks
    for (let i = 0; i < userValues.length; i++) {
      const userValue = userValues[i]
      if (!userValue) continue

      const rank = i + 1
      const { error: updateError } = await supabase
        .from('users')
        .update({ rank })
        .eq('id', userValue.userId)

      if (updateError) {
        result.errors.push(
          `Failed to update rank for user ${userValue.userId}: ${updateError.message}`
        )
      } else {
        result.ranked++
      }
    }
  } catch (err) {
    result.errors.push(
      `Rankings calculation failed: ${err instanceof Error ? err.message : 'Unknown error'}`
    )
  }

  return result
}
