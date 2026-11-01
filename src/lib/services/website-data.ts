import 'server-only'
import { createClient as createSupabaseClient } from '@supabase/supabase-js'
import type { Database } from '@/lib/supabase/types'

// Public data only, so no cookies: pages that use it can be cached.
function createClient() {
  return createSupabaseClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  )
}

export type WebsiteTeam =
  Database['public']['Functions']['get_market']['Returns'][number]
export type PublicPlayer =
  Database['public']['Functions']['get_public_leaderboard']['Returns'][number]

export async function getWebsiteMarket(): Promise<WebsiteTeam[]> {
  const supabase = createClient()
  const { data, error } = await supabase.rpc('get_market')
  if (error) {
    console.error('[WEBSITE] Market unavailable:', error.code)
    return []
  }
  return data ?? []
}

export async function getPublicLeaderboard(): Promise<PublicPlayer[] | null> {
  const supabase = createClient()
  const { data, error } = await supabase.rpc('get_public_leaderboard')
  if (error) {
    console.error('[WEBSITE] Leaderboard unavailable:', error.code)
    return null
  }
  return data ?? []
}

type Team = Database['public']['Tables']['teams']['Row']
type TeamPrice = Database['public']['Tables']['team_prices']['Row']

/** Every team, or one sport's, for the cached /teams pages. */
export async function getPublicTeams(sport?: Team['sport']): Promise<Team[]> {
  const supabase = createClient()
  let query = supabase.from('teams').select('*')
  if (sport) query = query.eq('sport', sport)
  const { data, error } = await query
  if (error) {
    console.error('[WEBSITE] Teams unavailable:', error.code)
    return []
  }
  return data ?? []
}

export async function getPublicTeamPrices(
  teamIds: string[]
): Promise<TeamPrice[]> {
  if (teamIds.length === 0) return []
  const supabase = createClient()
  const { data, error } = await supabase
    .from('team_prices')
    .select('*')
    .in('team_id', teamIds)
  if (error) {
    console.error('[WEBSITE] Team prices unavailable:', error.code)
    return []
  }
  return data ?? []
}
