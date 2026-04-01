'use server'

import { createClient } from '@/lib/supabase/server'
import {
  getPortfolioHistory,
  type PortfolioDataPoint,
} from '@/lib/supabase/repositories/portfolio-history'
import { getUserByUsername } from '@/lib/supabase/repositories/user'
import type {
  Team,
  TeamPrice,
  TeamPriceHistory,
  Holding,
  User,
} from '@/lib/supabase/types'
import { getActiveSports } from '@/lib/config/sports'

export interface TrendingTeam {
  id: string
  name: string
  abbreviation: string
  sport: string
  color: string
  currentPrice: number
  priceChange: number
  priceChangePercent: number
}

/**
 * Fetches the top 5 teams with the biggest price swings (positive or negative)
 * over the last 7 days
 */
export async function getTrendingTeams(): Promise<TrendingTeam[]> {
  try {
    const supabase = await createClient()

    // Calculate the cutoff date (7 days ago)
    const sevenDaysAgo = new Date()
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7)

    // Fetch teams for active sports only
    const activeSports = getActiveSports()
    const { data: teamsData, error: teamsError } = await supabase
      .from('teams')
      .select('*')
      .in('sport', activeSports)

    if (teamsError || !teamsData) {
      console.error('[DASHBOARD] Error fetching teams:', teamsError)
      return []
    }

    const teams = teamsData as Team[]

    // Fetch current pricing for all teams
    const teamIds = teams.map((team) => team.id)
    const { data: pricingsData, error: pricingsError } = await supabase
      .from('team_prices')
      .select('*')
      .in('team_id', teamIds)

    if (pricingsError || !pricingsData) {
      console.error('[DASHBOARD] Error fetching prices:', pricingsError)
      return []
    }

    const pricings = pricingsData as TeamPrice[]

    // Create a map of team_id to current pricing
    const pricingMap = new Map(pricings.map((p) => [p.team_id, p]))

    // Calculate 7-day changes for each team
    const teamsWithChanges = await Promise.all(
      teams.map(async (team) => {
        const currentPricing = pricingMap.get(team.id)

        if (!currentPricing) {
          return null
        }

        // Get price from 7 days ago (or oldest available if less than 7 days of data)
        let { data: historicalPriceData } = await supabase
          .from('team_price_history')
          .select('price')
          .eq('team_id', team.id)
          .lte('timestamp', sevenDaysAgo.toISOString())
          .order('timestamp', { ascending: false })
          .limit(1)
          .single()

        // If no 7-day-old price, try to get the oldest available price
        if (!historicalPriceData) {
          const { data: oldestPriceData } = await supabase
            .from('team_price_history')
            .select('price')
            .eq('team_id', team.id)
            .order('timestamp', { ascending: true })
            .limit(1)
            .single()

          historicalPriceData = oldestPriceData
        }

        const historicalPrice = historicalPriceData as Pick<
          TeamPriceHistory,
          'price'
        > | null

        // If still no historical price, use current price (0% change)
        const basePrice = historicalPrice?.price ?? currentPricing.current_price
        const priceChange = currentPricing.current_price - basePrice
        const priceChangePercent =
          basePrice > 0 ? (priceChange / basePrice) * 100 : 0

        return {
          id: team.id,
          name: team.full_name,
          abbreviation: team.team_abbreviation,
          sport: team.sport,
          color: team.color,
          currentPrice: currentPricing.current_price,
          priceChange,
          priceChangePercent,
          absoluteChange: Math.abs(priceChangePercent),
        }
      })
    )

    // Filter out null values, teams with price <= $0.49, and sort by absolute change (biggest swings)
    const validTeams = teamsWithChanges.filter(
      (team): team is NonNullable<typeof team> =>
        team !== null && team.currentPrice > 0.49
    )

    // Sort by absolute change and take top 5
    const topTrending = validTeams
      .sort((a, b) => b.absoluteChange - a.absoluteChange)
      .slice(0, 5)
      .map(
        ({
          id,
          name,
          abbreviation,
          sport,
          color,
          currentPrice,
          priceChange,
          priceChangePercent,
        }) => ({
          id,
          name,
          abbreviation,
          sport,
          color,
          currentPrice,
          priceChange,
          priceChangePercent,
        })
      )

    return topTrending
  } catch (error) {
    console.error('[DASHBOARD] Error fetching trending teams:', error)
    return []
  }
}

export interface PortfolioStats {
  totalValue: number // Cash balance + market value of holdings
  cashBalance: number
  holdingsValue: number
  totalGainLoss: number
  totalGainLossPercent: number
  totalCost: number
  holdingsCount: number
  rank: number | null
  dailyGainLoss: number
  dailyGainLossPercent: number
}

export type SparklineData = Record<string, number[]> // teamId -> prices[] asc

/**
 * Get portfolio statistics for the dashboard
 * Calculates total portfolio value (cash + holdings), gains/losses, etc.
 */
export async function getPortfolioStats(): Promise<PortfolioStats> {
  try {
    const supabase = await createClient()

    // Get authenticated user
    const {
      data: { user: authUser },
    } = await supabase.auth.getUser()

    if (!authUser) {
      return {
        totalValue: 0,
        cashBalance: 0,
        holdingsValue: 0,
        totalGainLoss: 0,
        totalGainLossPercent: 0,
        totalCost: 0,
        holdingsCount: 0,
        rank: null,
        dailyGainLoss: 0,
        dailyGainLossPercent: 0,
      }
    }

    // Get user's cash balance and holdings in parallel
    const [userResult, holdingsResult] = await Promise.all([
      supabase
        .from('users')
        .select('balance, deposits, rank')
        .eq('id', authUser.id)
        .single(),
      supabase.from('holdings').select('*').eq('user_id', authUser.id),
    ])

    const userData = userResult.data as Pick<
      User,
      'balance' | 'deposits' | 'rank'
    > | null
    const cashBalance = userData?.balance ?? 0
    const deposits = userData?.deposits ?? 10000
    const rank = userData?.rank ?? null

    const holdings = (holdingsResult.data || []) as Holding[]

    // Fetch yesterday's portfolio value for daily gain/loss
    const startOfToday = new Date()
    startOfToday.setHours(0, 0, 0, 0)
    const { data: yesterdaySnap } = await supabase
      .from('portfolio_history')
      .select('total_value')
      .eq('user_id', authUser.id)
      .lt('snapshot_at', startOfToday.toISOString())
      .order('snapshot_at', { ascending: false })
      .limit(1)
      .single()

    // If no holdings, return cash balance only
    if (holdings.length === 0) {
      const totalGainLoss = cashBalance - deposits
      const totalGainLossPercent = (totalGainLoss / deposits) * 100
      const yesterdayValue = yesterdaySnap?.total_value ?? cashBalance
      const dailyGainLoss = cashBalance - yesterdayValue
      const dailyGainLossPercent =
        yesterdayValue > 0 ? (dailyGainLoss / yesterdayValue) * 100 : 0

      return {
        totalValue: cashBalance,
        cashBalance,
        holdingsValue: 0,
        totalGainLoss,
        totalGainLossPercent,
        totalCost: 0,
        holdingsCount: 0,
        rank,
        dailyGainLoss,
        dailyGainLossPercent,
      }
    }

    // Get team IDs and fetch current prices
    const teamIds = holdings.map((h) => h.team_id)
    const { data: teamPricesData } = await supabase
      .from('team_prices')
      .select('team_id, current_price')
      .in('team_id', teamIds)

    const teamPrices = (teamPricesData || []) as Pick<
      TeamPrice,
      'team_id' | 'current_price'
    >[]

    // Create price lookup map
    const priceMap = new Map(
      teamPrices.map((p) => [p.team_id, p.current_price])
    )

    // Calculate holdings and total cost
    let holdingsValue = 0
    let totalCost = 0

    for (const holding of holdings) {
      const currentPrice = priceMap.get(holding.team_id)
      if (currentPrice !== undefined) {
        holdingsValue += holding.quantity * currentPrice
        totalCost += holding.total_cost
      }
    }

    // Calculate total portfolio value
    const totalValue = cashBalance + holdingsValue

    // Calculate total gain/loss (portfolio value vs deposits)
    const totalGainLoss = totalValue - deposits
    const totalGainLossPercent = (totalGainLoss / deposits) * 100

    const yesterdayValue = yesterdaySnap?.total_value ?? totalValue
    const dailyGainLoss = totalValue - yesterdayValue
    const dailyGainLossPercent =
      yesterdayValue > 0 ? (dailyGainLoss / yesterdayValue) * 100 : 0

    return {
      totalValue,
      cashBalance,
      holdingsValue,
      totalGainLoss,
      totalGainLossPercent,
      totalCost,
      holdingsCount: holdings.length,
      rank,
      dailyGainLoss,
      dailyGainLossPercent,
    }
  } catch (error) {
    console.error('[DASHBOARD] Error fetching portfolio stats:', error)
    return {
      totalValue: 0,
      cashBalance: 0,
      holdingsValue: 0,
      totalGainLoss: 0,
      totalGainLossPercent: 0,
      totalCost: 0,
      holdingsCount: 0,
      rank: null,
      dailyGainLoss: 0,
      dailyGainLossPercent: 0,
    }
  }
}

/**
 * Fetch 7-day price history for multiple teams in a single query.
 * Returns a map of teamId -> prices[] (ascending).
 */
export async function getHoldingsSparklineData(
  teamIds: string[]
): Promise<SparklineData> {
  if (teamIds.length === 0) return {}
  try {
    const supabase = await createClient()
    const cutoff = new Date()
    cutoff.setDate(cutoff.getDate() - 7)

    const { data, error } = await supabase
      .from('team_price_history')
      .select('team_id, price')
      .in('team_id', teamIds)
      .gte('timestamp', cutoff.toISOString())
      .order('timestamp', { ascending: true })

    if (error || !data) return {}

    const result: SparklineData = {}
    for (const row of data) {
      if (!result[row.team_id]) result[row.team_id] = []
      result[row.team_id]!.push(row.price)
    }
    return result
  } catch (error) {
    console.error('[DASHBOARD] Error fetching sparkline data:', error)
    return {}
  }
}

/**
 * Get portfolio chart data for the specified time range
 * Returns historical portfolio value data points for charting
 * @param timeRange - Time range for the chart data
 * @param username - Optional username to view another user's chart data
 */
export async function getPortfolioChartData(
  timeRange: '7d' | '30d' | '90d' | '180d' = '30d',
  username?: string
): Promise<PortfolioDataPoint[]> {
  try {
    const supabase = await createClient()

    // Convert time range to days
    const daysMap = {
      '7d': 7,
      '30d': 30,
      '90d': 90,
      '180d': 180,
    }

    const days = daysMap[timeRange]

    let userId: string

    if (username) {
      // Look up user by username
      const user = await getUserByUsername(username)
      if (!user) {
        return []
      }
      userId = user.id
    } else {
      // Get authenticated user
      const {
        data: { user: authUser },
      } = await supabase.auth.getUser()

      if (!authUser) {
        return []
      }
      userId = authUser.id
    }

    // Fetch portfolio history
    const data = await getPortfolioHistory(userId, days)

    return data
  } catch (error) {
    console.error('[DASHBOARD] Error fetching portfolio chart data:', error)
    return []
  }
}
