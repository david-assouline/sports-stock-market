/**
 * ONE-OFF REMEDIATION — settle the 2026 NBA and NHL seasons.
 *
 * Both championships were decided in June 2026 but no season payout ever ran,
 * so positions from that season sat live for three months while prices rolled
 * over onto the 2026-27 odds.
 *
 * Because the payout is late, it runs with `purchasedBefore` set to the moment
 * each title was decided. Holdings opened after that belong to the new season
 * and are deliberately left untouched — settling them would retire positions
 * their owners bought for a season that has not been played yet.
 *
 * Usage:
 *   npx tsx scripts/settle-2026-nba-nhl.ts            # dry run, writes nothing
 *   npx tsx scripts/settle-2026-nba-nhl.ts --execute  # perform the payouts
 */

import { config } from 'dotenv'
import { createClient } from '@supabase/supabase-js'
import { runSeasonPayout } from '@/lib/services/season-payout'
import type { Sport } from '@/lib/supabase/types'

config({ path: '.env.local' })

interface Settlement {
  sport: Sport
  championName: string
  /** Last instant that counts as "held during the 2026 season". */
  purchasedBefore: string
  seasonYear: number
}

const SETTLEMENTS: Settlement[] = [
  {
    sport: 'NBA',
    championName: 'New York Knicks',
    purchasedBefore: '2026-06-14T23:59:59Z',
    seasonYear: 2026,
  },
  {
    sport: 'NHL',
    championName: 'Carolina Hurricanes',
    purchasedBefore: '2026-06-15T23:59:59Z',
    seasonYear: 2026,
  },
]

const PAYOUT_PER_SHARE = 100

async function main() {
  const execute = process.argv.includes('--execute')

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !key) throw new Error('Supabase env vars missing')
  const supabase = createClient(url, key)

  console.log(execute ? '=== EXECUTING ===' : '=== DRY RUN (no writes) ===')

  for (const s of SETTLEMENTS) {
    console.log(`\n──────── ${s.sport} ${s.seasonYear} ────────`)

    // Resolve champion
    const { data: team } = await supabase
      .from('teams')
      .select('id, full_name')
      .eq('sport', s.sport)
      .eq('full_name', s.championName)
      .single()

    if (!team) throw new Error(`Champion not found: ${s.championName}`)
    console.log(`champion:        ${team.full_name} (${team.id})`)
    console.log(`cutoff:          ${s.purchasedBefore}`)

    // Guard: a completed payout already exists
    const { data: prior } = await supabase
      .from('season_payouts')
      .select('id, status')
      .eq('sport', s.sport)
      .eq('season_year', s.seasonYear)
      .maybeSingle()

    if (prior) {
      console.log(`SKIP — payout row already exists (status=${prior.status})`)
      continue
    }

    // Preflight counts — paginated; PostgREST caps a response at 1000 rows.
    const PAGE = 1000
    const rows: Array<{ user_id: string; team_id: string; quantity: number }> =
      []

    for (let offset = 0; ; offset += PAGE) {
      const { data, error } = await supabase
        .from('holdings')
        .select('user_id, team_id, quantity')
        .eq('sport', s.sport)
        .lte('first_purchased_at', s.purchasedBefore)
        .order('id', { ascending: true })
        .range(offset, offset + PAGE - 1)

      if (error) throw new Error(error.message)
      rows.push(...(data ?? []))
      if (!data || data.length < PAGE) break
    }

    const untouched = await supabase
      .from('holdings')
      .select('id', { count: 'exact', head: true })
      .eq('sport', s.sport)
      .gt('first_purchased_at', s.purchasedBefore)
    const winners = rows.filter((h) => h.team_id === team.id)
    const winnerShares = winners.reduce((n, h) => n + h.quantity, 0)
    const users = new Set(rows.map((h) => h.user_id))

    console.log(`settling:        ${rows.length} holdings, ${users.size} users`)
    console.log(
      `  champion:      ${winners.length} holders, ${winnerShares} shares`
    )
    console.log(
      `  payout:        $${(winnerShares * PAYOUT_PER_SHARE).toLocaleString()}`
    )
    console.log(`leaving intact:  ${untouched.count} holdings (new season)`)

    if (!execute) continue

    const result = await runSeasonPayout({
      sport: s.sport,
      championTeamId: team.id,
      seasonYear: s.seasonYear,
      payoutPerShare: PAYOUT_PER_SHARE,
      purchasedBefore: s.purchasedBefore,
      triggeredBy: 'settle-2026-nba-nhl-script',
    })

    console.log(
      `RESULT           status=${result.status} in ${result.duration}`
    )
    console.log(`  usersAffected: ${result.totalUsersAffected}`)
    console.log(`  winners:       ${result.totalWinnerUsers}`)
    console.log(`  paid:          $${result.totalAmountPaid.toLocaleString()}`)
    if (result.errors.length) {
      console.log(`  ERRORS (${result.errors.length}):`)
      result.errors.slice(0, 10).forEach((e) => console.log(`    - ${e}`))
    }
  }

  console.log('\nDone.')
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
