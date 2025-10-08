import { getDb } from '@/lib/db/client'
import type { TeamStock, LeagueSettings } from '@/lib/db/types'

// Configuration
const ODDS_API_KEY = process.env.ODDS_API_KEY || ''
const ODDS_API_URL = `https://api.the-odds-api.com/v4/sports/americanfootball_nfl_super_bowl_winner/odds/?apiKey=${ODDS_API_KEY}&regions=us&oddsFormat=decimal&bookmakers=fanduel`

// Fallback expected wins data (replace with sportsbook API later)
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

// Price calculation function per league
function calculateTeamPrice(
  fundamentals: {
    win_probability: number
    expected_wins: number
    shares_outstanding: number
  },
  settings: {
    dividend_per_win: number
    superbowl_payout: number
    house_edge: number
  }
): number {
  const dividendValue = fundamentals.expected_wins * settings.dividend_per_win
  const sbValue = fundamentals.win_probability * settings.superbowl_payout

  // Ownership adjustment: more shares = lower price, fewer shares = incentive
  const ownershipAdjustment = Math.max(
    0.8,
    1 - fundamentals.shares_outstanding / 100_000
  )

  return (sbValue + dividendValue) * ownershipAdjustment * settings.house_edge
}

export async function updateTeamStocksCron(): Promise<{
  success: boolean
  updated: number
  errors: string[]
}> {
  const errors: string[] = []
  let updated = 0

  try {
    console.log('🔄 Fetching latest odds from API...')
    const response = await fetch(ODDS_API_URL)
    if (!response.ok)
      throw new Error(
        `Odds API returned ${response.status}: ${response.statusText}`
      )

    const data: OddsResponse[] = await response.json()
    if (!data || !data[0]) throw new Error('No data returned from Odds API')

    const event = data[0]
    const bookmaker = event.bookmakers[0]
    if (!bookmaker) throw new Error('No bookmaker data available')
    const market = bookmaker.markets[0]
    if (!market) throw new Error('No market data available')
    const outcomes = market.outcomes

    // Normalize win probabilities
    const totalProbability = outcomes.reduce((sum, o) => sum + 1 / o.price, 0)

    const db = await getDb()
    const teamStocksCollection = db.collection<TeamStock>('team_stocks')
    const leagueSettingsCollection =
      db.collection<LeagueSettings>('league_settings')
    const leaguePriceCacheCollection = db.collection('league_team_prices')

    const now = new Date()

    for (const outcome of outcomes) {
      try {
        const teamName = outcome.name
        const decimalOdds = outcome.price
        const impliedProbability = 1 / decimalOdds
        const normalizedProbability = impliedProbability / totalProbability
        const expectedWins = expectedWinsData[teamName] || 8
        const teamId = teamName.toLowerCase().replace(/\s+/g, '_')

        // Update fundamentals (league-agnostic data)
        const teamStockDoc: Omit<TeamStock, '_id'> = {
          team_id: teamId,
          team_name: teamName,
          win_probability: normalizedProbability,
          expected_wins: expectedWins,
          last_updated: now,
        }
        await teamStocksCollection.updateOne(
          { team_id: teamId },
          { $set: teamStockDoc },
          { upsert: true }
        )

        // Update league-specific cached prices
        const leagues = await leagueSettingsCollection.find().toArray()
        for (const league of leagues) {
          // Get league-specific shares outstanding
          const leaguePrice = await leaguePriceCacheCollection.findOne({
            league_id: league.league_id,
            team_id: teamId,
          })
          const sharesOutstanding = leaguePrice?.shares_outstanding || 0

          const price = calculateTeamPrice(
            {
              win_probability: normalizedProbability,
              expected_wins: expectedWins,
              shares_outstanding: sharesOutstanding,
            },
            {
              dividend_per_win: league.dividend_per_win,
              superbowl_payout: league.superbowl_payout,
              house_edge: league.house_edge,
            }
          )

          await leaguePriceCacheCollection.updateOne(
            { league_id: league.league_id, team_id: teamId },
            {
              $set: { current_price: price, last_calculated: now },
              $setOnInsert: { shares_outstanding: 0 },
            },
            { upsert: true }
          )
        }

        updated++
        console.log(
          `✅ ${teamName} | P(win SB): ${(normalizedProbability * 100).toFixed(2)}% | Expected wins: ${expectedWins}`
        )
      } catch (err) {
        const msg = `Error updating ${outcome.name}: ${err instanceof Error ? err.message : 'Unknown error'}`
        console.error(`❌ ${msg}`)
        errors.push(msg)
      }
    }

    console.log(`✅ Team stocks updated! Total updated: ${updated}`)
    return { success: true, updated, errors }
  } catch (err) {
    const msg = `Failed to update team stocks: ${err instanceof Error ? err.message : 'Unknown error'}`
    console.error(`❌ ${msg}`)
    errors.push(msg)
    return { success: false, updated, errors }
  }
}
