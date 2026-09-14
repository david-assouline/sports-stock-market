/**
 * ONE-OFF REMEDIATION — unwind NFL positions bought at the frozen $10 price.
 *
 * NFL was switched off after the 2026 Super Bowl. Its prices were reset to a
 * uniform $10 and stopped being refreshed, but the team pages stayed reachable
 * and nothing gated buying, so users kept trading a market that no longer
 * meant anything.
 *
 * Every affected position is bought back at exactly what the user paid
 * (recorded as a SELL at average_cost, so the ledger stays consistent) and the
 * holding is removed. Users then re-enter at genuine Super Bowl odds once NFL
 * is repriced. Nobody profits or loses on a price the app should not have
 * quoted.
 *
 * The underlying hole is closed in executeBuyOrder, which now rejects buys
 * into an inactive sport.
 *
 * Usage:
 *   npx tsx scripts/refund-frozen-nfl-positions.ts            # dry run
 *   npx tsx scripts/refund-frozen-nfl-positions.ts --execute
 */

import { config } from 'dotenv'
import { createClient } from '@supabase/supabase-js'

config({ path: '.env.local' })

const SPORT = 'NFL'

async function main() {
  const execute = process.argv.includes('--execute')

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !key) throw new Error('Supabase env vars missing')
  const supabase = createClient(url, key)

  console.log(execute ? '=== EXECUTING ===' : '=== DRY RUN (no writes) ===')

  const { data: holdings, error } = await supabase
    .from('holdings')
    .select('id, user_id, team_id, quantity, average_cost, total_cost')
    .eq('sport', SPORT)
    .order('id', { ascending: true })

  if (error) throw new Error(error.message)
  if (!holdings?.length) {
    console.log('No NFL holdings to refund.')
    return
  }

  const { data: teams } = await supabase
    .from('teams')
    .select('id, full_name')
    .eq('sport', SPORT)
  const teamName = new Map((teams ?? []).map((t) => [t.id, t.full_name]))

  // Group by user so each balance is read and written once.
  const byUser = new Map<string, typeof holdings>()
  for (const h of holdings) {
    byUser.set(h.user_id, [...(byUser.get(h.user_id) ?? []), h])
  }

  const grandTotal = holdings.reduce((n, h) => n + Number(h.total_cost), 0)
  console.log(
    `${holdings.length} holdings, ${byUser.size} users, refunding $${grandTotal.toLocaleString()}`
  )

  if (!execute) {
    for (const [userId, hs] of byUser) {
      const t = hs.reduce((n, h) => n + Number(h.total_cost), 0)
      console.log(`  ${userId}  ${hs.length} position(s)  $${t.toFixed(2)}`)
    }
    return
  }

  let refunded = 0
  const errors: string[] = []

  for (const [userId, userHoldings] of byUser) {
    try {
      const { data: user, error: userErr } = await supabase
        .from('users')
        .select('balance')
        .eq('id', userId)
        .single()

      if (userErr || !user) {
        errors.push(`balance fetch failed for ${userId}: ${userErr?.message}`)
        continue
      }

      const refund = userHoldings.reduce((n, h) => n + Number(h.total_cost), 0)
      const newBalance = Number(user.balance) + refund

      const { error: balErr } = await supabase
        .from('users')
        .update({ balance: newBalance })
        .eq('id', userId)

      if (balErr) {
        errors.push(`balance update failed for ${userId}: ${balErr.message}`)
        continue
      }

      for (const h of userHoldings) {
        const name = teamName.get(h.team_id) ?? 'Unknown'
        const { error: txErr } = await supabase.from('transactions').insert({
          user_id: userId,
          type: 'SELL',
          team_id: h.team_id,
          quantity: h.quantity,
          price_per_share: h.average_cost,
          amount: h.total_cost,
          balance_after: newBalance,
          fee: 0,
          description: `Refund: ${h.quantity} ${name} share${h.quantity !== 1 ? 's' : ''} bought off-season at $${Number(h.average_cost).toFixed(2)} returned at cost. NFL has been repriced to live odds.`,
          status: 'COMPLETED',
        })
        if (txErr)
          errors.push(`tx failed ${userId}/${h.team_id}: ${txErr.message}`)
      }

      refunded += refund
    } catch (err) {
      errors.push(
        `${userId}: ${err instanceof Error ? err.message : 'Unknown'}`
      )
    }
  }

  // Remove the positions only after the ledger records exist. Deleted by the
  // exact ids that were refunded, so a position opened while this runs cannot
  // be removed without being paid back.
  const { error: delErr } = await supabase
    .from('holdings')
    .delete()
    .in(
      'id',
      holdings.map((h) => h.id)
    )

  if (delErr) errors.push(`delete failed: ${delErr.message}`)

  console.log(`refunded: $${refunded.toLocaleString()}`)
  console.log(`errors:   ${errors.length}`)
  errors.slice(0, 10).forEach((e) => console.log(`  - ${e}`))
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
