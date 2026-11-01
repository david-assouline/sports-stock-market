import assert from 'node:assert/strict'
import { test } from 'node:test'

// The cron jobs must refuse to run on the anon key. Under RLS it reads no
// users and writes no prices, so a fallback "succeeds" while doing nothing.
test('snapshot, rankings and pricing jobs fail loudly without the service key', async () => {
  const saved = {
    url: process.env.NEXT_PUBLIC_SUPABASE_URL,
    anon: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    service: process.env.SUPABASE_SERVICE_ROLE_KEY,
  }
  const previousFetch = globalThis.fetch
  process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://example.supabase.co'
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'anon-key'
  delete process.env.SUPABASE_SERVICE_ROLE_KEY
  let requests = 0
  globalThis.fetch = async () => {
    requests++
    throw new Error('Unexpected Supabase request')
  }
  try {
    const { createPortfolioSnapshots } =
      await import('../src/lib/services/portfolio-snapshot')
    const { calculateRankings } =
      await import('../src/lib/services/calculate-rankings')
    const { updateTeamPricingCron } =
      await import('../src/lib/services/team-pricing')

    await assert.rejects(
      createPortfolioSnapshots(),
      /SUPABASE_SERVICE_ROLE_KEY/
    )
    await assert.rejects(calculateRankings(), /SUPABASE_SERVICE_ROLE_KEY/)
    const pricing = await updateTeamPricingCron()
    assert.equal(pricing.success, false)
    assert.match(pricing.errors.join(' '), /SUPABASE_SERVICE_ROLE_KEY/)
    assert.equal(requests, 0)
  } finally {
    globalThis.fetch = previousFetch
    for (const [name, value] of [
      ['NEXT_PUBLIC_SUPABASE_URL', saved.url],
      ['NEXT_PUBLIC_SUPABASE_ANON_KEY', saved.anon],
      ['SUPABASE_SERVICE_ROLE_KEY', saved.service],
    ] as const) {
      if (value === undefined) delete process.env[name]
      else process.env[name] = value
    }
  }
})
