/**
 * Send (or resend) the championship payout email for one completed payout.
 *
 *   npx tsx scripts/send-season-payout-emails.ts <sport> <seasonYear>            # dry run
 *   npx tsx scripts/send-season-payout-emails.ts <sport> <seasonYear> --send
 *
 * triggerSeasonPayout sends it automatically; use this for payouts run from a
 * script and for retrying a partial send. A payout whose emails_sent_at is set
 * is never emailed again.
 */

import { config } from 'dotenv'
import { createClient } from '@supabase/supabase-js'
import { sendSeasonPayoutEmails } from '@/lib/services/season-payout-emails'

config({ path: '.env.local' })

async function main() {
  const [sport, year] = process.argv.slice(2)
  if (!sport || !year) throw new Error('Usage: <sport> <seasonYear> [--send]')
  const send = process.argv.includes('--send')

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !key) throw new Error('Supabase env vars missing')
  const db = createClient(url, key)

  const { data: payout, error } = await db
    .from('season_payouts')
    .select('id, status, emails_sent_at')
    .eq('sport', sport)
    .eq('season_year', Number(year))
    .single()
  if (error || !payout) throw new Error(`No ${sport} ${year} payout found`)
  console.log(
    `payout ${payout.id} status=${payout.status} emails_sent_at=${payout.emails_sent_at ?? '-'}`
  )

  const summary = await sendSeasonPayoutEmails(payout.id, { dryRun: !send, db })
  console.log(JSON.stringify(summary, null, 2))
  if (summary.errors.length) process.exitCode = 1
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err)
  process.exit(1)
})
