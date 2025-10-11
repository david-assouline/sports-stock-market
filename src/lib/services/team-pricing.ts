import connectDB from '@/lib/db/mongoose'
import TeamPricingModel from '@/lib/db/models/TeamPrices'
import TeamModel from '@/lib/db/models/Team'
import TeamPriceHistoryModel from '@/lib/db/models/TeamPriceHistory'

// Configuration
const ODDS_API_KEY = process.env.ODDS_API_KEY || ''

// Fallback expected wins data (will be replaced with API later)
const expectedWinsData: Record<string, number> = {
  'Buffalo Bills': 11.5,
  'Philadelphia Eagles': 11.5,
  'Detroit Lions': 11,
  'Green Bay Packers': 10,
  'Kansas City Chiefs': 10.5,
  'San Francisco 49ers': 10,
  'Baltimore Ravens': 10.5,
  'Cincinnati Bengals': 9.5,
  'Dallas Cowboys': 9,
  'Miami Dolphins': 9.5,
  'Los Angeles Chargers': 9,
  'Jacksonville Jaguars': 8.5,
  'New York Jets': 8,
  'Cleveland Browns': 8.5,
  'Pittsburgh Steelers': 8,
  'Houston Texans': 8,
  'Indianapolis Colts': 7.5,
  'Tennessee Titans': 7,
  'Las Vegas Raiders': 6.5,
  'Denver Broncos': 6,
  'New England Patriots': 5.5,
  'Seattle Seahawks': 8,
  'Los Angeles Rams': 7.5,
  'Atlanta Falcons': 7,
  'Tampa Bay Buccaneers': 7,
  'New Orleans Saints': 7,
  'Minnesota Vikings': 8.5,
  'Chicago Bears': 6,
  'Arizona Cardinals': 6,
  'Carolina Panthers': 5,
  'New York Giants': 5.5,
  'Washington Commanders': 6.5,
}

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
    dividend_per_win: 5.0,
    championship_payout: 100.0,
    house_edge: 0.95, // 5% house edge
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

  return (championshipValue + dividendValue) * settings.house_edge
}

export async function updateTeamPricingCron(): Promise<{
  success: boolean
  updated: number
  errors: string[]
}> {
  const errors: string[] = []
  let updated = 0

  try {
    console.log('[CRON] Connecting to MongoDB...')
    await connectDB()
    console.log('[CRON] MongoDB connected successfully')

    // Iterate through all supported sports
    for (const sportConfig of SUPPORTED_SPORTS) {
      console.log(
        `[CRON] 🔄 Fetching ${sportConfig.sport} championship odds from API...`
      )
      console.log(
        `[CRON] API URL: ${sportConfig.oddsApiUrl.replace(ODDS_API_KEY || '', 'API_KEY_REDACTED')}`
      )

      try {
        const response = await fetch(sportConfig.oddsApiUrl)
        console.log(`[CRON] API response status: ${response.status}`)

        if (!response.ok) {
          throw new Error(
            `Championship Odds API returned ${response.status}: ${response.statusText}`
          )
        }

        const data: OddsResponse[] = await response.json()
        console.log(`[CRON] API response data length: ${data?.length || 0}`)

        if (!data || !data[0]) {
          throw new Error('No data returned from Championship Odds API')
        }

        const event = data[0]
        const bookmaker = event.bookmakers[0]
        if (!bookmaker) throw new Error('No bookmaker data available')

        const market = bookmaker.markets[0]
        if (!market) throw new Error('No market data available')

        const outcomes = market.outcomes
        console.log(
          `[CRON] Processing ${outcomes.length} teams for ${sportConfig.sport}`
        )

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
            const expectedWins = expectedWinsData[teamFullName] || 8.0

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

            // Look up team by full_name and sport to get team_id
            console.log(
              `[CRON] Looking up team: ${teamFullName} (${sportConfig.sport})`
            )
            const team = await TeamModel.findOne({
              full_name: teamFullName,
              sport: sportConfig.sport,
            }).lean()

            if (!team) {
              throw new Error(
                `Team not found in teams collection: ${teamFullName} (${sportConfig.sport})`
              )
            }
            console.log(`[CRON] Found team with ID: ${team._id}`)

            // Save existing price to history before updating
            const existingPrice = await TeamPricingModel.findOne({
              team_id: team._id,
            }).lean()

            if (existingPrice) {
              console.log(
                `[CRON] Saving existing price to history: $${existingPrice.current_price}`
              )
              // Save historical record
              const historyRecord = await TeamPriceHistoryModel.create({
                team_id: existingPrice.team_id,
                championship_win_probability:
                  existingPrice.championship_win_probability,
                price: existingPrice.current_price,
                expected_wins: existingPrice.expected_wins,
                timestamp: existingPrice.last_updated,
              })
              console.log(
                `[CRON] History record created with ID: ${historyRecord._id}`
              )
            } else {
              console.log(
                `[CRON] No existing price found, will create new record`
              )
            }

            // Update team pricing using team_id
            console.log(
              `[CRON] Updating price for ${teamFullName} to $${currentPrice.toFixed(2)}`
            )
            const updatedRecord = await TeamPricingModel.findOneAndUpdate(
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
              `[CRON] Price updated successfully, record ID: ${updatedRecord?._id}`
            )

            updated++
            console.log(
              `[CRON] ✅ ${teamFullName} | Championship Win Probability: ${(normalizedProbability * 100).toFixed(2)}% | Expected Wins: ${expectedWins} | Price: $${currentPrice.toFixed(2)}`
            )
          } catch (err) {
            const msg = `Error updating ${outcome.name}: ${err instanceof Error ? err.message : 'Unknown error'}`
            console.error(`[CRON] ❌ ${msg}`)
            if (err instanceof Error && err.stack) {
              console.error(`[CRON] Stack trace:`, err.stack)
            }
            errors.push(msg)
          }
        }
      } catch (err) {
        const msg = `Failed to update ${sportConfig.sport} pricing: ${err instanceof Error ? err.message : 'Unknown error'}`
        console.error(`[CRON] ❌ ${msg}`)
        if (err instanceof Error && err.stack) {
          console.error(`[CRON] Stack trace:`, err.stack)
        }
        errors.push(msg)
      }
    }

    console.log(`[CRON] ✅ Team pricing updated! Total updated: ${updated}`)
    return { success: true, updated, errors }
  } catch (err) {
    const msg = `Failed to update team pricing: ${err instanceof Error ? err.message : 'Unknown error'}`
    console.error(`[CRON] ❌ ${msg}`)
    if (err instanceof Error && err.stack) {
      console.error(`[CRON] Stack trace:`, err.stack)
    }
    errors.push(msg)
    return { success: false, updated, errors }
  }
}
