/**
 * TEAM PRICING SERVICE
 *
 * Updates team prices based on championship odds
 */

import { createClient } from '@supabase/supabase-js'
import { getActiveSportConfigs, getActiveOddsApiKey } from '@/lib/config/sports'
import { normalizeTeamName } from '@/lib/config/team-name-mapping'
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
    const activeSports = getActiveSportConfigs()
    for (const sportConfig of activeSports) {
      try {
        const url = sportConfig.oddsApiUrl.replace(
          '__KEY__',
          getActiveOddsApiKey()
        )
        const response = await fetch(url)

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
            const teamFullName = normalizeTeamName(
              rawTeamName,
              sportConfig.sport
            )

            const decimalOdds = outcome.price
            const impliedProbability = 1 / decimalOdds
            const normalizedProbability = impliedProbability / totalProbability

            // Look up team
            const { data: teamData, error: teamError } = await supabase
              .from('teams')
              .select('*')
              .eq('full_name', teamFullName)
              .eq('sport', sportConfig.sport)
              .single()

            if (teamError) throw new Error(teamError.message)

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
            const { data: existingPriceData, error: priceReadError } =
              await supabase
                .from('team_prices')
                .select('*')
                .eq('team_id', team.id)
                .single()

            // A team may not have a price yet. Other read failures must not be
            // mistaken for an absent row and followed by an insert.
            if (priceReadError && priceReadError.code !== 'PGRST116')
              throw new Error(priceReadError.message)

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

              const { error: historyError } = await supabase
                .from('team_price_history')
                .insert(historyRecord)
              if (historyError) throw new Error(historyError.message)

              // Update existing price
              const { error: updateError } = await supabase
                .from('team_prices')
                .update({
                  championship_win_probability: normalizedProbability,
                  current_price: currentPrice,
                  last_updated: now,
                })
                .eq('team_id', team.id)
              if (updateError) throw new Error(updateError.message)
            } else {
              // Create new price record
              const { error: insertError } = await supabase
                .from('team_prices')
                .insert({
                  team_id: team.id,
                  championship_win_probability: normalizedProbability,
                  current_price: currentPrice,
                  last_updated: now,
                })
              if (insertError) throw new Error(insertError.message)
            }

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

    return { success: errors.length === 0, updated, errors }
  } catch (err) {
    const msg = `Failed to update team pricing: ${err instanceof Error ? err.message : 'Unknown'}`
    console.error(`[CRON] ${msg}`)
    errors.push(msg)
    return { success: false, updated, errors }
  }
}
