// Server-side reads only. ('use server' would expose every export as a public
// server action endpoint taking unvalidated arguments.)
import 'server-only'

import { unstable_rethrow } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import type { Team, TeamPrice, TeamPriceHistory } from '@/lib/supabase/types'
import { getActiveSports } from '@/lib/config/sports'

export interface TeamWithPricing {
  id: string
  fullName: string
  city: string
  teamName: string
  abbreviation: string
  sport: string
  color: string
  secondaryColor: string
  currentPrice: number
  priceChange: number
  priceChangePercent: number
  championshipProbability: number
  lastUpdated: Date
  isLocked: boolean
  lockReason?: string
  lockedUntil?: Date
}

export interface PriceHistoryPoint {
  date: string
  price: number
}

// Safe for server→client prop passing (Date → ISO string)
export interface SerializedTeamWithPricing extends Omit<
  TeamWithPricing,
  'lastUpdated' | 'lockedUntil'
> {
  lastUpdated: string
  lockedUntil?: string
}

/**
 * Fetches pricing data for a single team by ID
 * Returns SerializedTeamWithPricing (dates as ISO strings) for safe server→client passing
 */
export async function getTeamWithPricingById(
  team: Team
): Promise<SerializedTeamWithPricing | null> {
  try {
    const supabase = await createClient()

    const { data: pricingData } = await supabase
      .from('team_prices')
      .select('*')
      .eq('team_id', team.id)
      .single()

    const pricing = pricingData as TeamPrice | null

    if (!pricing) {
      return null
    }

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
    const priceChangePercent = previousPrice
      ? (priceChange / previousPrice.price) * 100
      : 0

    return {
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
  } catch (error) {
    unstable_rethrow(error)
    console.error('[MARKET] Error fetching team with pricing:', error)
    return null
  }
}

/**
 * Fetches all teams with their current pricing data
 */
export async function getTeamsWithPricing(): Promise<TeamWithPricing[]> {
  try {
    const supabase = await createClient()

    // Fetch teams for active sports only
    const activeSports = getActiveSports()

    const { data: teamsData, error: teamsError } = await supabase
      .from('teams')
      .select('*')
      .in('sport', activeSports)

    if (teamsError || !teamsData) {
      console.error('[MARKET] Error fetching teams:', teamsError)
      return []
    }

    const teams = teamsData as Team[]

    // Fetch all current pricing
    const teamIds = teams.map((team) => team.id)
    const { data: pricingsData, error: pricingsError } = await supabase
      .from('team_prices')
      .select('*')
      .in('team_id', teamIds)

    if (pricingsError) {
      console.error('[MARKET] Error fetching prices:', pricingsError)
      return []
    }

    const pricings = (pricingsData || []) as TeamPrice[]

    // Create a map of team_id to pricing
    const pricingMap = new Map(pricings.map((p) => [p.team_id, p]))

    // For each team, get the most recent historical price to calculate change
    const teamsWithPricing: TeamWithPricing[] = await Promise.all(
      teams.map(async (team) => {
        const pricing = pricingMap.get(team.id)

        if (!pricing) {
          // No pricing data available
          return {
            id: team.id,
            fullName: team.full_name,
            city: team.city,
            teamName: team.team_name,
            abbreviation: team.team_abbreviation,
            sport: team.sport,
            color: '',
            secondaryColor: '',
            currentPrice: 0,
            priceChange: 0,
            priceChangePercent: 0,
            championshipProbability: 0,
            lastUpdated: new Date(),
            isLocked: team.is_locked || false,
            lockReason: team.lock_reason || undefined,
            lockedUntil: team.locked_until
              ? new Date(team.locked_until)
              : undefined,
          }
        }

        // Get the price from 24 hours ago for daily change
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

        const priceChangePercent = previousPrice
          ? (priceChange / previousPrice.price) * 100
          : 0

        return {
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
          lastUpdated: new Date(pricing.last_updated),
          isLocked: team.is_locked || false,
          lockReason: team.lock_reason || undefined,
          lockedUntil: team.locked_until
            ? new Date(team.locked_until)
            : undefined,
        }
      })
    )

    // Sort by current price (highest first)
    return teamsWithPricing.sort((a, b) => b.currentPrice - a.currentPrice)
  } catch (error) {
    unstable_rethrow(error)
    console.error('[MARKET] Error fetching teams with pricing:', error)
    return []
  }
}

/**
 * Fetches historical price data for a specific team
 * @param teamId - The team's UUID
 * @param days - Number of days of history to fetch (7, 30, or 90)
 */
export async function getTeamPriceHistory(
  teamId: string,
  days: number = 30
): Promise<PriceHistoryPoint[]> {
  try {
    const supabase = await createClient()

    // Calculate the cutoff date
    const cutoffDate = new Date()
    cutoffDate.setDate(cutoffDate.getDate() - days)

    // Fetch historical prices for this team
    const { data: historyData, error } = await supabase
      .from('team_price_history')
      .select('price, timestamp')
      .eq('team_id', teamId)
      .gte('timestamp', cutoffDate.toISOString())
      .order('timestamp', { ascending: true })

    if (error) {
      console.error('[MARKET] Error fetching price history:', error)
      return []
    }

    const history = (historyData || []) as Pick<
      TeamPriceHistory,
      'price' | 'timestamp'
    >[]

    // Transform to chart format
    return history
      .map((record) => {
        const date = record.timestamp
          ? new Date(record.timestamp).toISOString().split('T')[0]
          : null
        if (!date) return null
        return {
          date,
          price: record.price,
        }
      })
      .filter((item): item is PriceHistoryPoint => item !== null)
  } catch (error) {
    console.error('[MARKET] Error fetching team price history:', error)
    return []
  }
}
