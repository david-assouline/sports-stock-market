import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  digestWindow,
  renderWeeklyDigest,
  type DigestMetrics,
  type PricingCheck,
} from '../src/lib/services/daily-app-digest-format'

const pricesOk: PricingCheck = { available: true, issues: [] }
const metrics: DigestMetrics = {
  new_accounts: 3,
  registrations: 2,
  buys: 5,
  sells: 2,
  traders: 3,
  shares_traded: 14,
  trade_volume: 123.45,
  referrals_redeemed: 2,
  referrals_completed: 1,
  referral_bonus_coins: 100,
  daily_open_players: 8,
  daily_shares: 4,
  share_value: 20,
  fallback_coin_rewards: 0,
  total_accounts: 100,
  total_registered_accounts: 90,
  total_traders: 50,
}
test('digest covers the last full Toronto Sunday–Saturday week, across DST', () => {
  // Sunday 2026-11-29, 11:00 Toronto (EST).
  const week = digestWindow(new Date('2026-11-29T16:00:00Z'))
  assert.equal(week.weekStart, '2026-11-22')
  assert.equal(week.weekEnd, '2026-11-28')
  assert.equal(week.start, '2026-11-22T05:00:00.000Z')
  assert.equal(week.end, '2026-11-29T05:00:00.000Z')
  assert.equal(week.previousStart, '2026-11-15T05:00:00.000Z')
  // Spring forward on Sunday 2026-03-08: a 167-hour week.
  const spring = digestWindow(new Date('2026-03-15T15:00:00Z'))
  assert.equal(spring.weekStart, '2026-03-08')
  assert.equal(spring.start, '2026-03-08T05:00:00.000Z')
  assert.equal(spring.end, '2026-03-15T04:00:00.000Z')
  // Fall back on Sunday 2026-11-01: a 169-hour week.
  const fall = digestWindow(new Date('2026-11-08T16:00:00Z'))
  assert.equal(fall.start, '2026-11-01T04:00:00.000Z')
  assert.equal(fall.end, '2026-11-08T05:00:00.000Z')
  // A manual send mid-week reports the last complete week.
  const midweek = digestWindow(new Date('2026-11-25T16:00:00Z'))
  assert.equal(midweek.weekStart, '2026-11-15')
  assert.equal(midweek.weekEnd, '2026-11-21')
  // Saturday late evening in Toronto is still the same week in progress.
  assert.equal(
    digestWindow(new Date('2026-11-29T04:30:00Z')).weekEnd,
    '2026-11-21'
  )
  // Spans the new year.
  const newYear = digestWindow(new Date('2027-01-03T16:00:00Z'))
  assert.equal(newYear.weekStart, '2026-12-27')
  assert.equal(newYear.weekEnd, '2027-01-02')
})
test('delivery is due only on Sunday mornings in Toronto, in winter and summer', () => {
  // Summer (EDT): 11:00 Toronto is 15:00 UTC.
  assert.equal(digestWindow(new Date('2026-10-04T15:00:00Z')).due, true)
  assert.equal(digestWindow(new Date('2026-10-04T18:00:00Z')).due, false)
  // Winter (EST): 11:00 Toronto is 16:00 UTC.
  assert.equal(digestWindow(new Date('2026-12-06T15:00:00Z')).due, false)
  assert.equal(digestWindow(new Date('2026-12-06T16:00:00Z')).due, true)
  assert.equal(digestWindow(new Date('2026-12-06T18:00:00Z')).due, true)
  // Same hours on other days never send.
  assert.equal(digestWindow(new Date('2026-12-07T16:00:00Z')).due, false)
  assert.equal(digestWindow(new Date('2026-12-05T16:00:00Z')).due, false)
})
test('digest never calls unavailable downloads zero and keeps gifts separate from trades', () => {
  const content = renderWeeklyDigest(
    { weekStart: '2026-10-04', weekEnd: '2026-10-10' },
    metrics,
    { ...metrics, buys: 0, sells: 0 },
    { available: false, reason: 'API access missing <private>' },
    pricesOk
  )
  assert.match(content.text, /New app installs \/ first opens: Unavailable/)
  assert.match(content.text, /Referrals sent: Unavailable/)
  assert.match(content.text, /Trades: 7/)
  assert.match(content.text, /Daily shares awarded: 4/)
  assert.match(content.text, /gifted shares excluded/)
  assert.ok(content.html.includes('&lt;private&gt;'))
  assert.ok(!content.html.includes('<private>'))
  assert.ok(!content.text.includes('Infinity'))
})
test('digest includes referral sends and omits the requested footer in HTML and text', () => {
  const content = renderWeeklyDigest(
    { weekStart: '2026-10-04', weekEnd: '2026-10-10' },
    metrics,
    metrics,
    {
      available: true,
      firstOpens: 12,
      androidFirstOpens: 10,
      iosFirstOpens: 2,
      activeUsers: 20,
      sessions: 25,
      firstTradeEvents: 4,
      referralsSent: 6,
      funnel: {
        signupPrompts: 5,
        authStarts: 4,
        confirmationsRequired: 2,
        emailConfirmations: 1,
        signUps: 3,
        firstTrades: 4,
      },
      timezone: 'America/Toronto',
      thresholded: true,
    },
    pricesOk
  )
  assert.match(content.text, /10 Android · 2 iOS/)
  assert.match(content.text, /Referrals sent: 6/)
  assert.match(
    content.text,
    /4 sign-ins started → 2 confirmation emails → 1 confirmed → 3 sign-ups/
  )
  for (const body of [content.text, content.html]) {
    assert.doesNotMatch(
      body,
      /registered players|players who have traded|View app analytics/
    )
    assert.doesNotMatch(
      body,
      /Database metrics cover|Registrations count|First opens measure|GA4 uses|Recorded daily app opens omit/
    )
  }
  assert.match(content.text, /same as previous week|\+0%/)
})
const unavailable = { available: false as const, reason: 'not configured' }
test('digest confirms prices are current when the pricing check finds nothing', () => {
  const content = renderWeeklyDigest(
    { weekStart: '2026-10-25', weekEnd: '2026-10-31' },
    metrics,
    metrics,
    unavailable,
    pricesOk
  )
  assert.equal(
    content.subject,
    'Sporty Stocks weekly summary — 2026-10-25 to 2026-10-31'
  )
  assert.match(content.text, /Prices: Up to date/)
  assert.doesNotMatch(
    content.text + content.html,
    /NEEDS ATTENTION|Needs attention/
  )
})
test('pricing problems lead the digest and its subject, by sport name', () => {
  const content = renderWeeklyDigest(
    { weekStart: '2026-10-25', weekEnd: '2026-10-31' },
    metrics,
    metrics,
    unavailable,
    {
      available: true,
      issues: [
        {
          sport: 'MLB',
          kind: 'payout_due',
          detail: 'No 2026 season payout is recorded <x>.',
        },
        { sport: 'NFL', kind: 'stale', detail: 'Not repriced for 13 hours.' },
      ],
    }
  )
  assert.equal(
    content.subject,
    'Needs attention: Baseball: run the season payout, Football: prices stale · Sporty Stocks weekly summary — 2026-10-25 to 2026-10-31'
  )
  assert.ok(
    content.text.startsWith(
      'Sporty Stocks weekly summary — 2026-10-25 to 2026-10-31\n\nNEEDS ATTENTION\nBaseball: run the season payout\nNo 2026 season payout is recorded <x>.\nFootball: prices stale'
    )
  )
  assert.ok(
    content.html.indexOf('Needs attention') <
      content.html.indexOf('App activity')
  )
  assert.ok(content.html.includes('recorded &lt;x&gt;.'))
  assert.doesNotMatch(
    content.text + content.html,
    /Prices: Up to date|\b(MLB|NFL|NBA|NHL)\b/
  )
})
test('a pricing check that could not run is flagged, not hidden', () => {
  const content = renderWeeklyDigest(
    { weekStart: '2026-10-25', weekEnd: '2026-10-31' },
    metrics,
    metrics,
    unavailable,
    {
      available: false,
      reason: 'teams read failed: boom',
    }
  )
  assert.match(
    content.subject,
    /^Needs attention: Pricing check could not run · /
  )
  assert.match(
    content.text,
    /NEEDS ATTENTION\nPricing check could not run\nteams read failed: boom/
  )
})
test('the digest lists credits and leads with a low key without hiding prices', () => {
  const content = renderWeeklyDigest(
    { weekStart: '2026-11-01', weekEnd: '2026-11-07' },
    metrics,
    metrics,
    { available: false, reason: 'not configured' },
    {
      available: true,
      issues: [
        {
          sport: 'ODDS_API_KEY',
          kind: 'odds_credits',
          detail: '20 credits left.',
        },
      ],
      oddsCredits: [
        { name: 'ODDS_API_KEY', active: true, remaining: 20 },
        { name: 'ODDS_API_KEY_2', active: false, remaining: 480 },
      ],
    }
  )
  assert.match(
    content.text,
    /NEEDS ATTENTION\nODDS_API_KEY: Odds API credits low/
  )
  assert.match(content.text, /Prices: Up to date/)
  assert.match(
    content.text,
    /Odds API credits: 20 · 480 \(ODDS_API_KEY \(serving\) · ODDS_API_KEY_2\)/
  )
})
