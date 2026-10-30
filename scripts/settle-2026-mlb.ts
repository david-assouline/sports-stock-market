/**
 * ONE-OFF — settle the 2026 MLB season and switch baseball off.
 *
 * The Milwaukee Brewers won the World Series in Game 5 on 2026-10-28. No book
 * lists 2027 futures yet, so every open baseball position belongs to the 2026
 * season and the payout runs without a purchasedBefore cutoff.
 *
 * Baseball is switched off in sport_settings before the payout, so nobody can
 * buy into a decided market while it settles. Sells stay open.
 *
 * Usage:
 *   npx tsx scripts/settle-2026-mlb.ts            # dry run, writes nothing
 *   npx tsx scripts/settle-2026-mlb.ts --execute  # switch off and pay out
 */

import { config } from 'dotenv'
import { createClient } from '@supabase/supabase-js'
import { runSeasonPayout } from '@/lib/services/season-payout'

config({ path: '.env.local' })

const SPORT = 'MLB' as const
const CHAMPION_NAME = 'Milwaukee Brewers'
const SEASON_YEAR = 2026
const PAYOUT_PER_SHARE = 100

async function main() {
  const execute = process.argv.includes('--execute')

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !key) throw new Error('Supabase env vars missing')
  const supabase = createClient(url, key)

  console.log(execute ? '=== EXECUTING ===' : '=== DRY RUN (no writes) ===')

  const { data: team } = await supabase
    .from('teams')
    .select('id, full_name')
    .eq('sport', SPORT)
    .eq('full_name', CHAMPION_NAME)
    .single()
  if (!team) throw new Error(`Champion not found: ${CHAMPION_NAME}`)
  console.log(`champion:   ${team.full_name} (${team.id})`)

  const { data: prior } = await supabase
    .from('season_payouts')
    .select('id, status')
    .eq('sport', SPORT)
    .eq('season_year', SEASON_YEAR)
    .maybeSingle()
  if (prior && prior.status !== 'FAILED') {
    console.log(`SKIP — payout row already exists (status=${prior.status})`)
    return
  }

  // Preflight counts — paginated; PostgREST caps a response at 1000 rows.
  const PAGE = 1000
  const rows: Array<{ user_id: string; team_id: string; quantity: number }> = []
  for (let offset = 0; ; offset += PAGE) {
    const { data, error } = await supabase
      .from('holdings')
      .select('user_id, team_id, quantity')
      .eq('sport', SPORT)
      .order('id', { ascending: true })
      .range(offset, offset + PAGE - 1)
    if (error) throw new Error(error.message)
    rows.push(...(data ?? []))
    if (!data || data.length < PAGE) break
  }

  const winners = rows.filter((h) => h.team_id === team.id)
  const winnerShares = winners.reduce((n, h) => n + h.quantity, 0)
  const users = new Set(rows.map((h) => h.user_id))
  console.log(`settling:   ${rows.length} holdings, ${users.size} users`)
  console.log(`  winners:  ${winners.length} holders, ${winnerShares} shares`)
  console.log(
    `  payout:   ${(winnerShares * PAYOUT_PER_SHARE).toLocaleString()} SC`
  )

  if (!execute) return

  const { error: offError } = await supabase
    .from('sport_settings')
    .update({ is_active: false, updated_at: new Date().toISOString() })
    .eq('sport', SPORT)
  if (offError) throw new Error(`Could not switch MLB off: ${offError.message}`)
  console.log('sport_settings: MLB switched off')

  const result = await runSeasonPayout({
    sport: SPORT,
    championTeamId: team.id,
    seasonYear: SEASON_YEAR,
    payoutPerShare: PAYOUT_PER_SHARE,
    triggeredBy: 'settle-2026-mlb-script',
  })

  console.log(`RESULT      status=${result.status} in ${result.duration}`)
  console.log(`  users:    ${result.totalUsersAffected}`)
  console.log(`  winners:  ${result.totalWinnerUsers}`)
  console.log(`  paid:     ${result.totalAmountPaid.toLocaleString()} SC`)
  if (result.errors.length) {
    console.log(`  ERRORS (${result.errors.length}):`)
    result.errors.slice(0, 10).forEach((e) => console.log(`    - ${e}`))
  }
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
