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

type TeamPriceHistory =
  Database['public']['Tables']['team_price_history']['Row']

/**
 * Each team's last recorded price at or before `at`, looking back one day.
 * Prices are recorded about six times a day, so a day's window per sport stays
 * far under the 1000-row response cap.
 */
export async function getPublicPricesAt(
  teamIds: string[],
  at: Date
): Promise<
  Map<string, Pick<TeamPriceHistory, 'price' | 'championship_win_probability'>>
> {
  const latest = new Map<
    string,
    Pick<TeamPriceHistory, 'price' | 'championship_win_probability'>
  >()
  if (teamIds.length === 0) return latest
  const supabase = createClient()
  const { data, error } = await supabase
    .from('team_price_history')
    .select('team_id, price, championship_win_probability, timestamp')
    .in('team_id', teamIds)
    .lte('timestamp', at.toISOString())
    .gte('timestamp', new Date(at.getTime() - 86_400_000).toISOString())
    .order('timestamp', { ascending: false })
  if (error) {
    console.error('[WEBSITE] Price history unavailable:', error.code)
    return latest
  }
  for (const row of data ?? [])
    if (!latest.has(row.team_id))
      latest.set(row.team_id, {
        price: row.price,
        championship_win_probability: row.championship_win_probability,
      })
  return latest
}

/**
 * Matchup slugs ("bos-vs-tor", canonical order) for teams in the same
 * division. These are the comparisons people search for; the other pairs stay
 * reachable but out of the index (see /compare/[sport]/[matchup]).
 */
export async function getDivisionPairs(
  sport: Team['sport']
): Promise<Map<string, string>> {
  const pairs = new Map<string, string>()
  const supabase = createClient()
  const [teams, divisions] = await Promise.all([
    supabase.from('teams').select('id, team_abbreviation').eq('sport', sport),
    supabase
      .from('team_divisions')
      .select('team_id, division')
      .eq('sport', sport),
  ])
  if (teams.error || divisions.error) {
    console.error(
      '[WEBSITE] Divisions unavailable:',
      teams.error?.code ?? divisions.error?.code
    )
    return pairs
  }
  const abbreviation = new Map(
    (teams.data ?? []).map((t) => [t.id, t.team_abbreviation.toLowerCase()])
  )
  const byDivision = new Map<string, string[]>()
  for (const row of divisions.data ?? []) {
    const abbr = abbreviation.get(row.team_id)
    if (!abbr) continue
    byDivision.set(row.division, [
      ...(byDivision.get(row.division) ?? []),
      abbr,
    ])
  }
  for (const [division, members] of byDivision) {
    const sorted = [...members].sort()
    for (let i = 0; i < sorted.length; i++)
      for (let j = i + 1; j < sorted.length; j++)
        pairs.set(`${sorted[i]}-vs-${sorted[j]}`, division)
  }
  return pairs
}

type Game = Database['public']['Tables']['games']['Row']

/** Finished games that started after `since`, newest first. */
export async function getRecentGames(
  since: Date
): Promise<
  Pick<Game, 'home_team' | 'away_team' | 'scores' | 'commence_time'>[]
> {
  const supabase = createClient()
  const { data, error } = await supabase
    .from('games')
    .select('home_team, away_team, scores, commence_time')
    .eq('completed', true)
    .gte('commence_time', since.toISOString())
    .order('commence_time', { ascending: false })
  if (error) {
    console.error('[WEBSITE] Games unavailable:', error.code)
    return []
  }
  return data ?? []
}

export type Champion =
  Database['public']['Functions']['get_champions']['Returns'][number]

/** Every finished season's champion and payout totals, newest first. */
export async function getChampions(): Promise<Champion[]> {
  const supabase = createClient()
  const { data, error } = await supabase.rpc('get_champions')
  if (error) {
    console.error('[WEBSITE] Champions unavailable:', error.code)
    return []
  }
  // numeric columns arrive as strings
  return (data ?? []).map((c) => ({
    ...c,
    amount_paid: Number(c.amount_paid),
    payout_per_share: Number(c.payout_per_share),
  }))
}

/** The champion's daily closing price through the end of its season. */
export async function getChampionPrices(
  sport: Champion['sport'],
  year: number
): Promise<{ day: string; price: number }[]> {
  const supabase = createClient()
  const { data, error } = await supabase.rpc('get_champion_prices', {
    p_sport: sport,
    p_year: year,
  })
  if (error) {
    console.error('[WEBSITE] Champion prices unavailable:', error.code)
    return []
  }
  return (data ?? []).map((d) => ({ day: d.day, price: Number(d.price) }))
}
