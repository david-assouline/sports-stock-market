/**
 * PRICING WATCHDOG
 *
 * Checks the prices themselves for the owner's daily summary email, so a
 * stall shows up there even when update-prices never runs, times out, or dies
 * before it records its health (pricing-health.ts emails about a sport that
 * errors on consecutive runs). Baseball froze for a week in October 2026 and
 * nobody noticed.
 *
 * Issues, per sport switched on in sport_settings:
 * - stale: no listed team (one not retired as out of the race) has a
 *   team_prices.last_updated newer than STALE_AFTER_MS, or at least
 *   PARTLY_STALE_TEAMS listed teams are that old while the rest are fresh (a
 *   run that times out partway, as basketball did on 2026-10-30). One long
 *   shot only a backup book lists can lag on its own, so a single team
 *   doesn't count.
 * - payout_due: the futures market has gone (no book has listed it for
 *   MARKET_GONE_AFTER_RUNS runs, or every team is out of the race) and no
 *   completed season payout is recorded for that year. season_year is the
 *   calendar year the championship was decided, which is the year the market
 *   closes. While payout_due is open, stale is not raised for the same sport:
 *   the payout is the action.
 */

import { createClient } from '@supabase/supabase-js'
import { ELIMINATED_LOCK_REASON } from '@/lib/services/lock-reasons'

export const STALE_AFTER_MS = 12 * 60 * 60 * 1000
export const MARKET_GONE_AFTER_RUNS = 2
export const PARTLY_STALE_TEAMS = 3

export interface PricingIssue {
  sport: string
  kind: 'stale' | 'payout_due'
  since: string | null
  detail: string
}

export interface WatchdogSnapshot {
  activeSports: string[]
  teams: {
    id: string
    sport: string
    is_locked: boolean
    lock_reason: string | null
  }[]
  prices: { team_id: string; last_updated: string }[]
  health: {
    sport: string
    status: string
    consecutive_failures: number
    first_failed_at: string | null
  }[]
  payouts: { sport: string; season_year: number; status: string }[]
}

export function findPricingIssues(
  snapshot: WatchdogSnapshot,
  now: Date
): PricingIssue[] {
  const issues: PricingIssue[] = []
  const updatedAt = new Map(
    snapshot.prices.map((p) => [p.team_id, p.last_updated])
  )
  const latest = (teamIds: string[]) =>
    teamIds
      .map((id) => updatedAt.get(id))
      .filter((at): at is string => !!at)
      .reduce<string | null>(
        (max, at) => (!max || Date.parse(at) > Date.parse(max) ? at : max),
        null
      )

  for (const sport of snapshot.activeSports) {
    const teams = snapshot.teams.filter((t) => t.sport === sport)
    if (teams.length === 0) continue
    const listed = teams.filter(
      (t) => !(t.is_locked && t.lock_reason === ELIMINATED_LOCK_REASON)
    )
    const health = snapshot.health.find((h) => h.sport === sport)

    // When did the market go? Every team out of the race counts from the last
    // retirement; a closed market from the start of its streak.
    let goneSince: string | null = null
    if (listed.length === 0) {
      goneSince = latest(teams.map((t) => t.id)) ?? now.toISOString()
    } else if (
      health?.status === 'market_closed' &&
      health.consecutive_failures >= MARKET_GONE_AFTER_RUNS
    ) {
      goneSince = health.first_failed_at ?? now.toISOString()
    }

    if (goneSince) {
      const seasonYear = new Date(goneSince).getUTCFullYear()
      const payouts = snapshot.payouts.filter(
        (p) => p.sport === sport && p.season_year === seasonYear
      )
      if (!payouts.some((p) => p.status === 'COMPLETED')) {
        const detail = payouts.some((p) => p.status === 'PENDING')
          ? `The ${seasonYear} season payout is stuck PENDING (a crashed run). Clean it up, then run it again from /admin.`
          : payouts.some((p) => p.status === 'FAILED')
            ? `The ${seasonYear} season payout FAILED. Run it again from /admin.`
            : `No ${seasonYear} season payout is recorded. Once the championship is decided, run it from /admin (pass purchasedBefore, the time of the title, if it is late). Trading in this sport closes on its own after two runs with no market and stays closed until the payout completes; positions get repriced against next season's odds as soon as a book lists them.`
        issues.push({
          sport,
          kind: 'payout_due',
          since: goneSince,
          detail: `No book lists the futures market. ${detail}`,
        })
        continue
      }
    }

    if (listed.length === 0) continue
    const last = latest(listed.map((t) => t.id))
    if (last && now.getTime() - Date.parse(last) < STALE_AFTER_MS) {
      const behind = listed.filter((t) => {
        const at = updatedAt.get(t.id)
        return !at || now.getTime() - Date.parse(at) >= STALE_AFTER_MS
      })
      if (behind.length >= PARTLY_STALE_TEAMS)
        issues.push({
          sport,
          kind: 'stale',
          since: null,
          detail: `${behind.length} of ${listed.length} listed teams haven't been repriced for over ${STALE_AFTER_MS / 3_600_000} hours while the rest are current. update-prices is likely timing out or failing on some writes; check its Vercel logs.`,
        })
      continue
    }
    const hours = last
      ? Math.floor((now.getTime() - Date.parse(last)) / (60 * 60 * 1000))
      : null
    issues.push({
      sport,
      kind: 'stale',
      since: last,
      detail: [
        last
          ? `No listed team has been repriced for ${hours} hours (last ${last}). update-prices runs every 4 hours.`
          : 'No listed team has a price.',
        goneSince
          ? "No book lists the futures market and this season is paid out, so prices stay frozen until books list next season. Until then players can still trade at these prices; switch the sport off in sport_settings if that's wrong."
          : 'Check the update-prices cron in Vercel and the pricing_sport_health table.',
      ].join(' '),
    })
  }

  return issues
}

/**
 * Read what the checks need with the service role and return the open
 * issues. Throws when the check cannot run, so the summary can say so.
 */
export async function getPricingIssues(
  now = new Date()
): Promise<PricingIssue[]> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !serviceKey) throw new Error('service role not set')

  const supabase = createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
  const read = async <T>(
    what: string,
    query: PromiseLike<{ data: unknown; error: { message: string } | null }>
  ): Promise<T[]> => {
    const { data, error } = await query
    if (error) throw new Error(`${what} read failed: ${error.message}`)
    return (data ?? []) as T[]
  }

  // Every table here is far under the 1000-row response cap (about 125
  // teams, one row per sport or season otherwise).
  const settings = await read<{ sport: string; is_active: boolean }>(
    'sport_settings',
    supabase.from('sport_settings').select('sport, is_active')
  )
  const activeSports = settings.filter((s) => s.is_active).map((s) => s.sport)
  const [teams, prices, health, payouts] = await Promise.all([
    read<WatchdogSnapshot['teams'][number]>(
      'teams',
      supabase
        .from('teams')
        .select('id, sport, is_locked, lock_reason')
        .in('sport', activeSports)
    ),
    read<WatchdogSnapshot['prices'][number]>(
      'team_prices',
      supabase.from('team_prices').select('team_id, last_updated')
    ),
    read<WatchdogSnapshot['health'][number]>(
      'pricing_sport_health',
      supabase
        .from('pricing_sport_health')
        .select('sport, status, consecutive_failures, first_failed_at')
    ),
    read<WatchdogSnapshot['payouts'][number]>(
      'season_payouts',
      supabase.from('season_payouts').select('sport, season_year, status')
    ),
  ])

  return findPricingIssues(
    { activeSports, teams, prices, health, payouts },
    now
  )
}
