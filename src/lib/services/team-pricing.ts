import connectDB from '@/lib/db/mongoose'
import TeamPricingModel from '@/lib/db/models/TeamPrices'
import TeamModel from '@/lib/db/models/Team'
import TeamPriceHistoryModel from '@/lib/db/models/TeamPriceHistory'
import { scrapeNFLWinTotals } from '@/lib/scripts/expected-wins-scraper'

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

/**
 * Converts American odds to implied probability
 * @param odds - American odds string (e.g., "-115" or "+110")
 * @returns Implied probability as a decimal (0-1)
 */
function americanOddsToImpliedProbability(odds: string): number {
  const numericOdds = parseFloat(odds)
  if (isNaN(numericOdds)) return 0.5 // Default to 50% if invalid

  if (numericOdds < 0) {
    // Negative odds: probability = |odds| / (|odds| + 100)
    return Math.abs(numericOdds) / (Math.abs(numericOdds) + 100)
  } else {
    // Positive odds: probability = 100 / (odds + 100)
    return 100 / (numericOdds + 100)
  }
}

/**
 * Calculates market-adjusted expected wins from over/under odds
 * @param line - The over/under line (e.g., 9.5)
 * @param overOdds - American odds for over (e.g., "-115")
 * @param underOdds - American odds for under (e.g., "-105")
 * @returns Adjusted expected wins
 */
function calculateExpectedWins(
  line: number,
  overOdds?: string,
  underOdds?: string
): number {
  if (!overOdds || !underOdds) {
    return line // If no odds available, use the line as-is
  }

  const overProb = americanOddsToImpliedProbability(overOdds)
  const underProb = americanOddsToImpliedProbability(underOdds)

  // Normalize probabilities to remove vig
  const total = overProb + underProb
  const normalizedOverProb = overProb / total

  // Adjust expected wins based on which side is favored
  // If over is > 50%, expect more wins than the line
  // We use a simple linear adjustment within ±0.5 of the line
  const adjustment = (normalizedOverProb - 0.5) * 1.0
  return line + adjustment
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

    // Scrape expected wins data for NFL (once for all sports)
    console.log('[CRON] Fetching expected wins data...')
    const expectedWinsData = await scrapeNFLWinTotals()
    console.log(
      `[CRON] Scraped ${expectedWinsData.length} teams:`,
      expectedWinsData.map((d) => d.team).join(', ')
    )
    const expectedWinsMap = new Map(
      expectedWinsData.map((data) => [data.team, data])
    )

    // Iterate through all supported sports
    for (const sportConfig of SUPPORTED_SPORTS) {
      try {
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
            // We'll get the team_name to match with expected wins data
            const team = await TeamModel.findOne({
              full_name: teamFullName,
              sport: sportConfig.sport,
            }).lean()

            if (!team) {
              throw new Error(
                `Team not found in teams collection: ${teamFullName} (${sportConfig.sport})`
              )
            }

            // Get expected wins data using team_name (e.g., "Eagles")
            const teamWinsData = expectedWinsMap.get(team.team_name)
            if (!teamWinsData) {
              console.warn(
                `[CRON] No expected wins data found for ${team.team_name} (${teamFullName})`
              )
            }
            const expectedWins = teamWinsData
              ? calculateExpectedWins(
                  teamWinsData.expectedWins,
                  teamWinsData.overOdds,
                  teamWinsData.underOdds
                )
              : 8.0 // Fallback if not found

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

    return { success: true, updated, errors }
  } catch (err) {
    const msg = `Failed to update team pricing: ${err instanceof Error ? err.message : 'Unknown error'}`
    console.error(`[CRON] ${msg}`)
    errors.push(msg)
    return { success: false, updated, errors }
  }
}
