/**
 * RANKINGS CALCULATION SERVICE
 *
 * Calculates user rankings based on portfolio value
 */

import { createClient } from '@supabase/supabase-js'

export interface RankingsResult {
  totalUsers: number
  ranked: number
  errors: string[]
}

/**
 * Calculate and update rankings for all users
 * Rankings are based on the latest portfolio snapshot total value
 *
 * The ranking itself runs inside Postgres (`recalculate_user_rankings`), which
 * ranks every user in one statement. The previous implementation looped in the
 * client at two round trips per user; past ~250 users that overran the cron's
 * 60s budget and left the rest of the leaderboard unranked.
 */
export async function calculateRankings(): Promise<RankingsResult> {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  // Service key only: under the anon key RLS hides other users' rows.
  const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY

  if (!supabaseUrl || !supabaseKey) {
    throw new Error(
      'Supabase configuration not found (NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY)'
    )
  }

  const supabase = createClient(supabaseUrl, supabaseKey)

  const result: RankingsResult = {
    totalUsers: 0,
    ranked: 0,
    errors: [],
  }

  try {
    const { count, error: countError } = await supabase
      .from('users')
      .select('id', { count: 'exact', head: true })

    if (countError) {
      throw new Error(`Failed to count users: ${countError.message}`)
    }

    result.totalUsers = count ?? 0

    const { data, error } = await supabase.rpc('recalculate_user_rankings')

    if (error) {
      throw new Error(`Failed to recalculate rankings: ${error.message}`)
    }

    // The function returns how many rows it changed, so a run where every rank
    // is already correct reports 0 without meaning nobody is ranked.
    result.ranked = typeof data === 'number' ? data : 0
  } catch (err) {
    result.errors.push(
      `Rankings calculation failed: ${err instanceof Error ? err.message : 'Unknown error'}`
    )
  }

  return result
}
