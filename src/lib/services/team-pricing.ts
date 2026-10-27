/**
 * TEAM PRICING SERVICE
 *
 * Updates team prices based on championship odds
 */

import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { getActiveSportConfigs, getActiveOddsApiKey } from '@/lib/config/sports'
import { normalizeTeamName } from '@/lib/config/team-name-mapping'
import { ELIMINATED_LOCK_REASON } from '@/lib/services/lock-reasons'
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
    key?: string
    markets: Array<{
      outcomes: OddsOutcome[]
    }>
  }>
}

// FanDuel prices every market it offers. Books pull a futures market as the
// field narrows (FanDuel dropped the 2026 World Series once it began), so the
// next book in this order takes over instead of the sport's prices freezing.
const BOOKMAKER_PREFERENCE = ['fanduel', 'draftkings', 'betmgm', 'betrivers']

export { ELIMINATED_LOCK_REASON }

/**
 * How one sport's pricing went in a run.
 * - ok: prices written (or nothing needed writing)
 * - market_closed: the odds service answered but no book lists the futures
 *   market. Prices are kept as they are and nobody is retired, since an empty
 *   list says nothing about who is still in the race.
 * - failed: the request failed or at least one team could not be priced
 */
export type SportPricingStatus = 'ok' | 'market_closed' | 'failed'

export interface SportPricingResult {
  sport: string
  status: SportPricingStatus
  detail: string | null
}

export const MARKET_CLOSED_DETAIL =
  'No bookmaker lists the championship market. Prices kept as they were.'

function preferredOutcomes(
  bookmakers: OddsResponse['bookmakers']
): OddsOutcome[] | undefined {
  const rank = (key: string | undefined) => {
    const index = BOOKMAKER_PREFERENCE.indexOf(key ?? '')
    return index === -1 ? BOOKMAKER_PREFERENCE.length : index
  }
  return bookmakers
    .filter((b) => b.markets[0]?.outcomes.length)
    .sort((a, b) => rank(a.key) - rank(b.key))[0]?.markets[0]?.outcomes
}

/**
 * Books drop a team from the championship market once it is knocked out.
 * They also drop long shots from one list now and then, so only a team that
 * no book lists counts as out. It is priced at 0 and locked, which keeps it
 * out of trades and share gifts; pricing unlocks it if a book lists it again.
 */
async function retireEliminatedTeams(
  supabase: SupabaseClient,
  sport: string,
  listedNames: Set<string>,
  now: string
): Promise<{ retired: number; errors: string[] }> {
  const errors: string[] = []
  let retired = 0

  const { data: teamsData, error: teamsError } = await supabase
    .from('teams')
    .select('id, full_name, is_locked, lock_reason')
    .eq('sport', sport)
  if (teamsError) throw new Error(teamsError.message)
  const teams = (teamsData ?? []) as Pick<
    Team,
    'id' | 'full_name' | 'is_locked' | 'lock_reason'
  >[]

  // A listed name with no team is a mapping gap, not an elimination. Retiring
  // anything then could zero a team that is still alive.
  const known = new Set(teams.map((t) => t.full_name))
  const unknown = [...listedNames].filter((name) => !known.has(name))
  if (unknown.length > 0) {
    throw new Error(
      `Eliminations skipped, no team matches ${unknown.map((n) => `"${n}"`).join(', ')}`
    )
  }

  const out = teams.filter((t) => !listedNames.has(t.full_name))
  if (out.length === 0) return { retired, errors }

  const { data: pricesData, error: pricesError } = await supabase
    .from('team_prices')
    .select('*')
    .in(
      'team_id',
      out.map((t) => t.id)
    )
  if (pricesError) throw new Error(pricesError.message)
  const prices = new Map(
    ((pricesData ?? []) as TeamPrice[]).map((p) => [p.team_id, p])
  )

  for (const team of out) {
    try {
      const price = prices.get(team.id)
      const priced =
        !!price &&
        (price.current_price !== 0 || price.championship_win_probability !== 0)
      const locked =
        team.is_locked && team.lock_reason === ELIMINATED_LOCK_REASON
      if (!priced && locked) continue

      if (price && priced) {
        const { error: historyError } = await supabase
          .from('team_price_history')
          .insert({
            team_id: price.team_id,
            championship_win_probability: price.championship_win_probability,
            price: price.current_price,
            timestamp: price.last_updated,
          } satisfies TeamPriceHistoryInsert)
        if (historyError) throw new Error(historyError.message)

        const { error: updateError } = await supabase
          .from('team_prices')
          .update({
            championship_win_probability: 0,
            current_price: 0,
            last_updated: now,
          })
          .eq('team_id', team.id)
        if (updateError) throw new Error(updateError.message)
      }

      if (!locked) {
        // No locked_until: the game-lock sweep only clears expired locks.
        const { error: lockError } = await supabase
          .from('teams')
          .update({
            is_locked: true,
            lock_reason: ELIMINATED_LOCK_REASON,
            locked_until: null,
          })
          .eq('id', team.id)
        if (lockError) throw new Error(lockError.message)
      }

      retired++
    } catch (err) {
      errors.push(
        `Error retiring ${team.full_name}: ${err instanceof Error ? err.message : 'Unknown'}`
      )
    }
  }

  return { retired, errors }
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
  sports: SportPricingResult[]
}> {
  const errors: string[] = []
  const sports: SportPricingResult[] = []
  let updated = 0

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  const supabaseServiceKey =
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY

  if (!supabaseUrl || !supabaseServiceKey) {
    return {
      success: false,
      updated: 0,
      errors: ['Supabase not configured'],
      sports,
    }
  }

  const supabase = createClient(supabaseUrl, supabaseServiceKey)

  try {
    const activeSports = getActiveSportConfigs()
    for (const sportConfig of activeSports) {
      const sportErrors: string[] = []
      let marketClosed = false
      try {
        const url = sportConfig.oddsApiUrl.replace(
          '__KEY__',
          getActiveOddsApiKey()
        )
        const response = await fetch(url)

        if (!response.ok) {
          throw new Error(`Championship Odds API returned ${response.status}`)
        }

        const data: unknown = await response.json()
        if (!Array.isArray(data)) {
          throw new Error('Championship Odds API returned an unexpected body')
        }

        // An empty list, or an event no book prices, means every book has
        // pulled the futures market. Keep prices; retiring against an empty
        // list would zero every team.
        const event = data[0] as OddsResponse | undefined
        const outcomes = event
          ? preferredOutcomes(event.bookmakers ?? [])
          : undefined
        if (!event || !outcomes) {
          marketClosed = true
          console.warn(
            `[CRON] ${sportConfig.sport} market closed: ${MARKET_CLOSED_DETAIL}`
          )
          continue
        }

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

              // Listed again (a new season's market): trading reopens.
              if (
                team.is_locked &&
                team.lock_reason === ELIMINATED_LOCK_REASON
              ) {
                const { error: unlockError } = await supabase
                  .from('teams')
                  .update({
                    is_locked: false,
                    lock_reason: null,
                    locked_until: null,
                  })
                  .eq('id', team.id)
                if (unlockError) throw new Error(unlockError.message)
              }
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
            sportErrors.push(msg)
          }
        }

        const listedNames = new Set(
          event.bookmakers.flatMap((b) =>
            b.markets.flatMap((m) =>
              m.outcomes.map((o) =>
                normalizeTeamName(o.name, sportConfig.sport)
              )
            )
          )
        )
        const eliminated = await retireEliminatedTeams(
          supabase,
          sportConfig.sport,
          listedNames,
          now
        )
        updated += eliminated.retired
        for (const msg of eliminated.errors) {
          console.error(`[CRON] ${msg}`)
          sportErrors.push(msg)
        }
      } catch (err) {
        const msg = `Failed to update ${sportConfig.sport} pricing: ${err instanceof Error ? err.message : 'Unknown'}`
        console.error(`[CRON] ${msg}`)
        sportErrors.push(msg)
      } finally {
        errors.push(...sportErrors)
        sports.push({
          sport: sportConfig.sport,
          status:
            sportErrors.length > 0
              ? 'failed'
              : marketClosed
                ? 'market_closed'
                : 'ok',
          detail:
            sportErrors.length > 0
              ? sportErrors.join('\n')
              : marketClosed
                ? MARKET_CLOSED_DETAIL
                : null,
        })
      }
    }

    return { success: errors.length === 0, updated, errors, sports }
  } catch (err) {
    const msg = `Failed to update team pricing: ${err instanceof Error ? err.message : 'Unknown'}`
    console.error(`[CRON] ${msg}`)
    errors.push(msg)
    return { success: false, updated, errors, sports }
  }
}
