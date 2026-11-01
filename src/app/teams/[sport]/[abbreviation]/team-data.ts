import { createClient as createSupabaseClient } from '@supabase/supabase-js'
import type {
  Database,
  Sport,
  Team,
  TeamPrice,
  TeamPriceHistory,
} from '@/lib/supabase/types'
import type { SerializedTeamWithPricing } from '@/lib/services/market-data'

// Static anon client — no cookies, safe for generateStaticParams, generateMetadata, and SSG
export function createStaticClient() {
  return createSupabaseClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  )
}

export async function fetchTeamData(abbreviation: string, sport: Sport) {
  const supabase = createStaticClient()

  const { data: teamData } = await supabase
    .from('teams')
    .select('*')
    .eq('sport', sport)
    .ilike('team_abbreviation', abbreviation)
    .single()

  if (!teamData) return null

  const team = teamData as Team

  const { data: pricingData } = await supabase
    .from('team_prices')
    .select('*')
    .eq('team_id', team.id)
    .single()

  const pricing = pricingData as TeamPrice | null

  if (!pricing) return null

  const oneDayAgo = new Date()
  oneDayAgo.setDate(oneDayAgo.getDate() - 1)

  const { data: previousPriceData } = await supabase
    .from('team_price_history')
    .select('price')
    .eq('team_id', team.id)
    .lte('timestamp', oneDayAgo.toISOString())
    .order('timestamp', { ascending: false })
    .limit(1)
    .single()

  const previousPrice = previousPriceData as Pick<
    TeamPriceHistory,
    'price'
  > | null
  const priceChange = previousPrice
    ? pricing.current_price - previousPrice.price
    : 0
  const priceChangePercent =
    previousPrice && previousPrice.price > 0
      ? (priceChange / previousPrice.price) * 100
      : 0

  const serialized: SerializedTeamWithPricing = {
    id: team.id,
    fullName: team.full_name,
    city: team.city,
    teamName: team.team_name,
    abbreviation: team.team_abbreviation,
    sport: team.sport,
    color: team.color,
    secondaryColor: team.secondary_color,
    currentPrice: pricing.current_price,
    priceChange,
    priceChangePercent,
    championshipProbability: pricing.championship_win_probability,
    lastUpdated: new Date(pricing.last_updated).toISOString(),
    isLocked: team.is_locked || false,
    lockReason: team.lock_reason || undefined,
    lockedUntil: team.locked_until
      ? new Date(team.locked_until).toISOString()
      : undefined,
  }

  return serialized
}
