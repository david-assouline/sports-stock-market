import connectDB from '@/lib/db/mongoose'
import TeamPricingModel from '@/lib/db/models/TeamPrices'
import TeamModel from '@/lib/db/models/Team'
import TeamPriceHistoryModel from '@/lib/db/models/TeamPriceHistory'

// Configuration
const ODDS_API_KEY = process.env.ODDS_API_KEY || ''

// Supported sports configuration
interface SportConfig {
  sport: string
  oddsApiKey: string
  oddsApiUrl: string
  dividend_per_win: number
  championship_payout: number
  house_edge: number
}

const SUPPORTED_SPORTS: SportConfig[] = [
  {
    sport: 'NFL',
    oddsApiKey: 'americanfootball_nfl_super_bowl_winner',
    oddsApiUrl: `https://api.the-odds-api.com/v4/sports/americanfootball_nfl_super_bowl_winner/odds/?apiKey=${ODDS_API_KEY}&regions=us&oddsFormat=decimal&bookmakers=fanduel`,
    dividend_per_win: 2.0,
    championship_payout: 100.0,
    house_edge: 0.95,
  },
  // Add more sports here in the future
]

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

interface ESPNProjection {
  projectedWins: number
  projectedLosses: number
  chanceToWinDivision?: number
  chanceToWinThisWeek?: number
}

interface StandingsStat {
  name: string
  value: string
}

interface StandingsTeamEntry {
  team: {
    id: string
  }
  stats: StandingsStat[]
}

interface StandingsGroup {
  standings: {
    entries: StandingsTeamEntry[]
  }
}

interface ConferenceGroup {
  groups: StandingsGroup[]
}

interface StandingsResponse {
  content: {
    standings: {
      groups: ConferenceGroup[]
    }
  }
}

/**
 * Fetches current win totals from ESPN standings
 * @returns Map of ESPN team ID to current wins
 */
async function fetchESPNStandings(): Promise<Map<number, number>> {
  const winsMap = new Map<number, number>()

  try {
    const url = 'https://cdn.espn.com/core/nfl/standings?xhr=1'
    const response = await fetch(url)

    if (!response.ok) {
      console.error(`[ESPN] Failed to fetch standings: ${response.status}`)
      return winsMap
    }

    const data: StandingsResponse = await response.json()

    // Navigate through nested structure: conferences → divisions → teams
    const conferences = data.content?.standings?.groups
    if (!conferences) {
      console.error('[ESPN] Invalid standings structure')
      return winsMap
    }

    for (const conference of conferences) {
      const divisions = conference.groups
      if (!divisions) continue

      for (const division of divisions) {
        const entries = division.standings?.entries
        if (!entries) continue

        for (const entry of entries) {
          const teamId = parseInt(entry.team.id, 10)
          const winsStat = entry.stats.find((stat) => stat.name === 'wins')

          if (winsStat) {
            const wins = parseFloat(winsStat.value)
            winsMap.set(teamId, wins)
          }
        }
      }
    }

    console.log(`[ESPN] Fetched current wins for ${winsMap.size} teams`)
    return winsMap
  } catch (error) {
    console.error('[ESPN] Error fetching standings:', error)
    return winsMap
  }
}

/**
 * Fetches team projection data from ESPN API
 * @param espnId - The ESPN team ID
 * @returns Projection data including projected wins and losses
 */
async function fetchESPNProjection(
  espnId: number
): Promise<ESPNProjection | null> {
  try {
    const url = `https://sports.core.api.espn.com/v2/sports/football/leagues/nfl/seasons/2025/teams/${espnId}/projection`
    const response = await fetch(url)

    if (!response.ok) {
      console.warn(
        `[ESPN] Failed to fetch projection for team ${espnId}: ${response.status}`
      )
      return null
    }

    const data = await response.json()

    return {
      projectedWins: data.projectedWins ?? 8.5,
      projectedLosses: data.projectedLosses ?? 8.5,
      chanceToWinDivision: data.chanceToWinDivision,
      chanceToWinThisWeek: data.chanceToWinThisWeek,
    }
  } catch (error) {
    console.error(`[ESPN] Error fetching projection for team ${espnId}:`, error)
    return null
  }
}

// Price calculation function
function calculateTeamPrice(
  championshipWinProbability: number,
  expectedWins: number,
  settings: {
    dividend_per_win: number
    championship_payout: number
    house_edge: number
  }
): number {
  const dividendValue = expectedWins * settings.dividend_per_win
  const championshipValue =
    championshipWinProbability * settings.championship_payout

  const price = (championshipValue + dividendValue) * settings.house_edge

  // Round to 2 decimal places
  return Math.round(price * 100) / 100
}

export async function updateTeamPricingCron(): Promise<{
  success: boolean
  updated: number
  errors: string[]
}> {
  const errors: string[] = []
  let updated = 0

  try {
    await connectDB()

    console.log('[CRON] Starting team pricing update...')

    // Fetch current standings (wins) for all teams
    console.log('[CRON] Fetching current standings...')
    const currentWinsMap = await fetchESPNStandings()

    // Iterate through all supported sports
    for (const sportConfig of SUPPORTED_SPORTS) {
      try {
        console.log(
          `[CRON] Fetching championship odds for ${sportConfig.sport}...`
        )
        const response = await fetch(sportConfig.oddsApiUrl)

        if (!response.ok) {
          throw new Error(
            `Championship Odds API returned ${response.status}: ${response.statusText}`
          )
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

        // Normalize championship win probabilities
        const totalProbability = outcomes.reduce(
          (sum, o) => sum + 1 / o.price,
          0
        )

        const now = new Date()

        for (const outcome of outcomes) {
          try {
            const teamFullName = outcome.name
            const decimalOdds = outcome.price
            const impliedProbability = 1 / decimalOdds
            const normalizedProbability = impliedProbability / totalProbability

            // Look up team by matching full_name from championship odds
            const team = await TeamModel.findOne({
              full_name: teamFullName,
              sport: sportConfig.sport,
            }).lean()

            if (!team) {
              throw new Error(
                `Team not found in teams collection: ${teamFullName} (${sportConfig.sport})`
              )
            }

            // Fetch ESPN projection data
            console.log(
              `[CRON] Fetching ESPN projection for ${team.full_name} (ESPN ID: ${team.espn_id})`
            )
            const projection = await fetchESPNProjection(team.espn_id)

            if (!projection) {
              console.warn(
                `[CRON] No ESPN projection data found for ${team.full_name}, skipping`
              )
              continue
            }

            // Get current wins from standings
            const currentWins = currentWinsMap.get(team.espn_id) ?? 0

            // Calculate remaining expected wins
            // If team already has more wins than projected, use a minimum value
            const projectedWins = projection.projectedWins
            const remainingExpectedWins = Math.max(
              0.5, // Minimum remaining wins
              projectedWins - currentWins
            )

            console.log(
              `[CRON] ${team.full_name}: ${currentWins} current wins, ${projectedWins.toFixed(2)} projected → ${remainingExpectedWins.toFixed(2)} remaining`
            )

            const expectedWins = remainingExpectedWins

            // Calculate current price
            const currentPrice = calculateTeamPrice(
              normalizedProbability,
              expectedWins,
              {
                dividend_per_win: sportConfig.dividend_per_win,
                championship_payout: sportConfig.championship_payout,
                house_edge: sportConfig.house_edge,
              }
            )

            // Save existing price to history before updating
            const existingPrice = await TeamPricingModel.findOne({
              team_id: team._id,
            }).lean()

            if (existingPrice) {
              // Save historical record
              await TeamPriceHistoryModel.create({
                team_id: existingPrice.team_id,
                championship_win_probability:
                  existingPrice.championship_win_probability,
                price: existingPrice.current_price,
                expected_wins: existingPrice.expected_wins,
                timestamp: existingPrice.last_updated,
              })
            }

            // Update team pricing using team_id
            await TeamPricingModel.findOneAndUpdate(
              { team_id: team._id },
              {
                team_id: team._id,
                championship_win_probability: normalizedProbability,
                expected_wins: expectedWins,
                current_price: currentPrice,
                last_updated: now,
              },
              { new: true, upsert: true }
            )

            console.log(
              `[CRON] ✓ Updated ${team.full_name}: $${currentPrice} (${remainingExpectedWins.toFixed(2)} remaining wins)`
            )
            updated++
          } catch (err) {
            const msg = `Error updating ${outcome.name}: ${err instanceof Error ? err.message : 'Unknown error'}`
            console.error(`[CRON] ${msg}`)
            errors.push(msg)
          }
        }
      } catch (err) {
        const msg = `Failed to update ${sportConfig.sport} pricing: ${err instanceof Error ? err.message : 'Unknown error'}`
        console.error(`[CRON] ${msg}`)
        errors.push(msg)
      }
    }

    console.log(`[CRON] Pricing update complete: ${updated} teams updated`)
    return { success: true, updated, errors }
  } catch (err) {
    const msg = `Failed to update team pricing: ${err instanceof Error ? err.message : 'Unknown error'}`
    console.error(`[CRON] ${msg}`)
    errors.push(msg)
    return { success: false, updated, errors }
  }
}
