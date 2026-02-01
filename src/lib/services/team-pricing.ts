/**
 * TEAM PRICING SERVICE
 *
 * Updates team prices based on championship odds and projections
 */

import { createClient } from '@supabase/supabase-js'
import * as cheerio from 'cheerio'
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

function normalizeNHLTeamName(teamName: string): string {
  const nameMap: Record<string, string> = {
    'Montréal Canadiens': 'Montreal Canadiens',
    'St Louis Blues': 'St. Louis Blues',
  }

  return nameMap[teamName] || teamName
}

async function fetchNHLCurrentWins(): Promise<Map<string, number>> {
  const winsMap = new Map<string, number>()

  try {
    const url = 'https://www.hockey-reference.com/leagues/NHL_2026.html'
    const response = await fetch(url)

    if (!response.ok) {
      console.error(
        `[HOCKEY_REF] Failed to fetch standings: ${response.status}`
      )
      return winsMap
    }

    const html = await response.text()
    const $ = cheerio.load(html)

    $('table').each((_, table) => {
      $(table)
        .find('tbody tr')
        .each((_, row) => {
          const $row = $(row)
          if ($row.hasClass('thead')) return

          let teamName = $row.find('th[data-stat="team_name"]').text().trim()
          if (!teamName) {
            teamName = $row.find('td[data-stat="team_name"]').text().trim()
          }

          const winsCell = $row.find('td[data-stat="wins"]')
          const currentWins = parseInt(winsCell.text().trim())

          if (teamName && !isNaN(currentWins)) {
            const normalizedName = normalizeNHLTeamName(teamName)
            winsMap.set(normalizedName, currentWins)
          }
        })
    })

    console.log(
      `[HOCKEY_REF] Fetched current wins for ${winsMap.size} NHL teams`
    )
    return winsMap
  } catch (error) {
    console.error('[HOCKEY_REF] Error fetching current standings:', error)
    return winsMap
  }
}

async function fetchHockeyReferenceProjections(): Promise<Map<string, number>> {
  const projectionsMap = new Map<string, number>()

  try {
    const url = 'https://www.hockey-reference.com/friv/playoff_prob.fcgi'
    const response = await fetch(url)

    if (!response.ok) {
      console.error(
        `[HOCKEY_REF] Failed to fetch projections: ${response.status}`
      )
      return projectionsMap
    }

    const html = await response.text()
    const $ = cheerio.load(html)

    $('table.stats_table').each((_, table) => {
      $(table)
        .find('tbody tr')
        .each((_, row) => {
          const $row = $(row)
          if ($row.hasClass('thead')) return

          const teamCell = $row.find('td[data-stat="team_name"]')
          const teamName = teamCell.text().trim()

          const winsCell = $row.find('td[data-stat="wins_avg"]')
          const projectedWins = parseFloat(winsCell.text().trim())

          if (teamName && !isNaN(projectedWins)) {
            const normalizedName = normalizeNHLTeamName(teamName)
            projectionsMap.set(normalizedName, projectedWins)
          }
        })
    })

    console.log(
      `[HOCKEY_REF] Fetched projections for ${projectionsMap.size} NHL teams`
    )
    return projectionsMap
  } catch (error) {
    console.error('[HOCKEY_REF] Error fetching projections:', error)
    return projectionsMap
  }
}

async function fetchESPNProjection(
  espnId: number | null
): Promise<ESPNProjection | null> {
  if (espnId === null) {
    return null
  }

  try {
    const url = `https://sports.core.api.espn.com/v2/sports/football/leagues/nfl/seasons/2025/teams/${espnId}/projection`
    const response = await fetch(url)

    if (!response.ok) {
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
      let nflCurrentWinsMap: Map<number, number> | undefined
      let nhlCurrentWinsMap: Map<string, number> | undefined
      let nhlProjectionsMap: Map<string, number> | undefined

      if (sportConfig.sport === 'NFL') {
        console.log('[CRON] Fetching NFL current standings...')
        nflCurrentWinsMap = await fetchESPNStandings()
      } else if (sportConfig.sport === 'NHL') {
        console.log('[CRON] Fetching NHL data from Hockey Reference...')
        nhlCurrentWinsMap = await fetchNHLCurrentWins()
        nhlProjectionsMap = await fetchHockeyReferenceProjections()
      }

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

            // Fetch sport-specific projection data
            let expectedWins: number

            if (sportConfig.sport === 'NHL') {
              const projectedWins = nhlProjectionsMap?.get(team.full_name)
              const currentWins = nhlCurrentWinsMap?.get(team.full_name) ?? 0

              if (!projectedWins) {
                expectedWins = 10.0
              } else {
                expectedWins = Math.max(0.5, projectedWins - currentWins)
              }
            } else if (sportConfig.sport === 'NFL') {
              if (team.espn_id === null) {
                expectedWins = 8.5
              } else {
                const projection = await fetchESPNProjection(team.espn_id)

                if (!projection) {
                  continue
                }

                const currentWins = nflCurrentWinsMap?.get(team.espn_id) ?? 0
                expectedWins = Math.max(
                  0.5,
                  projection.projectedWins - currentWins
                )
              }
            } else {
              expectedWins = 8.5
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
                expected_wins: existingPrice.expected_wins,
                timestamp: existingPrice.last_updated,
              }

              await supabase.from('team_price_history').insert(historyRecord)

              // Update existing price
              await supabase
                .from('team_prices')
                .update({
                  championship_win_probability: normalizedProbability,
                  expected_wins: expectedWins,
                  current_price: currentPrice,
                  last_updated: now,
                })
                .eq('team_id', team.id)
            } else {
              // Create new price record
              await supabase.from('team_prices').insert({
                team_id: team.id,
                championship_win_probability: normalizedProbability,
                expected_wins: expectedWins,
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
