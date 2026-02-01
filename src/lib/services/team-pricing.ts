/**
 * TEAM PRICING SERVICE
 *
 * Updates team prices based on championship odds
 */

import { createClient } from '@supabase/supabase-js'
import { getActiveSportConfigs } from '@/lib/config/sports'
import type {
  Team,
  TeamPrice,
  TeamPriceHistoryInsert,
} from '@/lib/supabase/types'

interface OddsOutcome {
  name: string
  price: number
}

interface OddsResponse {
  bookmakers: Array<{
    markets: Array<{
      outcomes: OddsOutcome[]
    }>
  }>
}

function normalizeNHLTeamName(teamName: string): string {
  const nameMap: Record<string, string> = {
    'Montréal Canadiens': 'Montreal Canadiens',
    'St Louis Blues': 'St. Louis Blues',
  }

  return nameMap[teamName] || teamName
}

function calculateTeamPrice(
  championshipWinProbability: number,
  settings: {
    championship_payout: number
    house_edge: number
  }
): number {
  const championshipValue =
    championshipWinProbability * settings.championship_payout
  const price = championshipValue * settings.house_edge
  return Math.round(price * 100) / 100
}

export async function updateTeamPricingCron(): Promise<{
  success: boolean
  updated: number
  errors: string[]
}> {
  const errors: string[] = []
  let updated = 0

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  const supabaseServiceKey =
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY

  if (!supabaseUrl || !supabaseServiceKey) {
    return { success: false, updated: 0, errors: ['Supabase not configured'] }
  }

  const supabase = createClient(supabaseUrl, supabaseServiceKey)

  try {
    console.log('[CRON] Starting team pricing update...')

    const activeSports = getActiveSportConfigs()
    for (const sportConfig of activeSports) {
      try {
        console.log(
          `[CRON] Fetching championship odds for ${sportConfig.sport}...`
        )
        const response = await fetch(sportConfig.oddsApiUrl)

        if (!response.ok) {
          throw new Error(`Championship Odds API returned ${response.status}`)
        }

        const data: OddsResponse[] = await response.json()

        if (!data || !data[0]) {
          throw new Error('No data returned from Championship Odds API')
        }

        const event = data[0]
        const bookmaker = event.bookmakers[0]
        if (!bookmaker) throw new Error('No bookmaker data available')

        const market = bookmaker.markets[0]
        if (!market) throw new Error('No market data available')

        const outcomes = market.outcomes

        const totalProbability = outcomes.reduce(
          (sum, o) => sum + 1 / o.price,
          0
        )

        const now = new Date().toISOString()

        for (const outcome of outcomes) {
          try {
            const rawTeamName = outcome.name
            const teamFullName =
              sportConfig.sport === 'NHL'
                ? normalizeNHLTeamName(rawTeamName)
                : rawTeamName

            const decimalOdds = outcome.price
            const impliedProbability = 1 / decimalOdds
            const normalizedProbability = impliedProbability / totalProbability

            // Look up team
            const { data: teamData } = await supabase
              .from('teams')
              .select('*')
              .eq('full_name', teamFullName)
              .eq('sport', sportConfig.sport)
              .single()

            const team = teamData as Team | null

            if (!team) {
              throw new Error(
                `Team not found: "${teamFullName}" (${sportConfig.sport})`
              )
            }

            const currentPrice = calculateTeamPrice(normalizedProbability, {
              championship_payout: sportConfig.championship_payout,
              house_edge: sportConfig.house_edge,
            })

            // Get existing price to save to history
            const { data: existingPriceData } = await supabase
              .from('team_prices')
              .select('*')
              .eq('team_id', team.id)
              .single()

            const existingPrice = existingPriceData as TeamPrice | null

            if (existingPrice) {
              // Save historical record
              const historyRecord: TeamPriceHistoryInsert = {
                team_id: existingPrice.team_id,
                championship_win_probability:
                  existingPrice.championship_win_probability,
                price: existingPrice.current_price,
                timestamp: existingPrice.last_updated,
              }

              await supabase.from('team_price_history').insert(historyRecord)

              // Update existing price
              await supabase
                .from('team_prices')
                .update({
                  championship_win_probability: normalizedProbability,
                  current_price: currentPrice,
                  last_updated: now,
                })
                .eq('team_id', team.id)
            } else {
              // Create new price record
              await supabase.from('team_prices').insert({
                team_id: team.id,
                championship_win_probability: normalizedProbability,
                current_price: currentPrice,
                last_updated: now,
              })
            }

            console.log(`[CRON] Updated ${team.full_name}: $${currentPrice}`)
            updated++
          } catch (err) {
            const msg = `Error updating ${outcome.name}: ${err instanceof Error ? err.message : 'Unknown'}`
            console.error(`[CRON] ${msg}`)
            errors.push(msg)
          }
        }
      } catch (err) {
        const msg = `Failed to update ${sportConfig.sport} pricing: ${err instanceof Error ? err.message : 'Unknown'}`
        console.error(`[CRON] ${msg}`)
        errors.push(msg)
      }
    }

    console.log(`[CRON] Pricing update complete: ${updated} teams updated`)
    return { success: true, updated, errors }
  } catch (err) {
    const msg = `Failed to update team pricing: ${err instanceof Error ? err.message : 'Unknown'}`
    console.error(`[CRON] ${msg}`)
    errors.push(msg)
    return { success: false, updated, errors }
  }
}
