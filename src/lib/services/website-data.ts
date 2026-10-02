import 'server-only'
import { createClient } from '@/lib/supabase/server'
import type { Database } from '@/lib/supabase/types'

export type WebsiteTeam =
  Database['public']['Functions']['get_market']['Returns'][number]
export type PublicPlayer =
  Database['public']['Functions']['get_public_leaderboard']['Returns'][number]

export async function getWebsiteMarket(): Promise<WebsiteTeam[]> {
  const supabase = await createClient()
  const { data, error } = await supabase.rpc('get_market')
  if (error) {
    console.error('[WEBSITE] Market unavailable:', error.code)
    return []
  }
  return data ?? []
}

export async function getPublicLeaderboard(): Promise<PublicPlayer[] | null> {
  const supabase = await createClient()
  const { data, error } = await supabase.rpc('get_public_leaderboard')
  if (error) {
    console.error('[WEBSITE] Leaderboard unavailable:', error.code)
    return null
  }
  return data ?? []
}
