import { readFileSync, writeFileSync } from 'node:fs'
import { config } from 'dotenv'
import { createClient } from '@supabase/supabase-js'
import {
  digestMetricsSchema,
  digestWindow,
  renderWeeklyDigest,
} from '../src/lib/services/daily-app-digest-format'
import { getAppAnalytics } from '../src/lib/services/app-analytics-report'
import { getPricingIssues } from '../src/lib/services/pricing-watchdog'

async function main() {
  config({ path: '.env.local', quiet: true })
  if (process.argv.includes('--with-google'))
    process.env.GA4_SERVICE_ACCOUNT_JSON = readFileSync(
      'apps/mobile/google-service-account.json',
      'utf8'
    )
  const db = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { persistSession: false } }
  )
  const window = digestWindow()
  const [current, previous, analytics, issues] = await Promise.all([
    db.rpc('get_daily_app_digest', {
      p_start: window.start,
      p_end: window.end,
    }),
    db.rpc('get_daily_app_digest', {
      p_start: window.previousStart,
      p_end: window.start,
    }),
    getAppAnalytics(window.weekStart, window.weekEnd),
    getPricingIssues(),
  ])
  if (current.error || previous.error)
    throw new Error('Digest database reads failed')
  const content = renderWeeklyDigest(
    window,
    digestMetricsSchema.parse(current.data),
    digestMetricsSchema.parse(previous.data),
    analytics,
    { available: true, issues }
  )
  writeFileSync('/tmp/sporty-weekly-summary.html', content.html, {
    mode: 0o600,
  })
  writeFileSync('/tmp/sporty-weekly-summary.txt', content.text, { mode: 0o600 })
  console.log(content.text)
  console.log('Read-only email preview: /tmp/sporty-weekly-summary.html')
}
void main().catch(() => {
  console.error('Digest preview failed; no email was sent.')
  process.exitCode = 1
})
