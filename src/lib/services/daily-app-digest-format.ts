import { sportName } from '@sporty/brand'
import { z } from 'zod'

export const DIGEST_TIMEZONE = 'America/Toronto'
export const DIGEST_RECIPIENT = 'david.raphael.assouline@gmail.com'

const count = z.number().int().nonnegative()
export const digestMetricsSchema = z.object({
  new_accounts: count,
  registrations: count,
  buys: count,
  sells: count,
  traders: count,
  shares_traded: z.number().nonnegative(),
  trade_volume: z.number().nonnegative(),
  referrals_redeemed: count,
  referrals_completed: count,
  referral_bonus_coins: z.number().nonnegative(),
  daily_open_players: count,
  daily_shares: count,
  share_value: z.number().nonnegative(),
  fallback_coin_rewards: z.number().nonnegative(),
  total_accounts: count,
  total_registered_accounts: count,
  total_traders: count,
})
export type DigestMetrics = z.infer<typeof digestMetricsSchema>
export type AppAnalytics =
  | {
      available: true
      firstOpens: number
      androidFirstOpens: number
      iosFirstOpens: number
      activeUsers: number
      sessions: number
      firstTradeEvents: number
      referralsSent: number
      timezone: string
      thresholded: boolean
    }
  | { available: false; reason: string }
// From src/lib/services/pricing-watchdog.ts.
export type PricingCheck =
  | {
      available: true
      issues: { sport: string; kind: 'stale' | 'payout_due'; detail: string }[]
    }
  | { available: false; reason: string }

function torontoParts(now: Date) {
  return Object.fromEntries(
    new Intl.DateTimeFormat('en-CA', {
      timeZone: DIGEST_TIMEZONE,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hourCycle: 'h23',
    })
      .formatToParts(now)
      .map((p) => [p.type, p.value])
  )
}
function shiftDay(day: string, delta: number) {
  const date = new Date(`${day}T12:00:00Z`)
  date.setUTCDate(date.getUTCDate() + delta)
  return date.toISOString().slice(0, 10)
}
function midnight(day: string) {
  const target = Date.parse(`${day}T00:00:00Z`)
  let guess = target
  for (let i = 0; i < 3; i++) {
    const p = torontoParts(new Date(guess))
    const local = Date.parse(
      `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}:${p.second}Z`
    )
    guess += target - local
  }
  return new Date(guess).toISOString()
}
export function digestWindow(now = new Date()) {
  const p = torontoParts(now)
  const today = `${p.year}-${p.month}-${p.day}`
  const day = shiftDay(today, -1)
  const previousDay = shiftDay(day, -1)
  return {
    day,
    previousDay,
    start: midnight(day),
    end: midnight(today),
    previousStart: midnight(previousDay),
    // UTC cron fires twice to support EST/EDT, with an hourly retry during the morning.
    due: Number(p.hour) >= 11 && Number(p.hour) <= 13,
  }
}
const number = (value: number) =>
  new Intl.NumberFormat('en-CA', { maximumFractionDigits: 2 }).format(value)
function change(value: number, previous: number) {
  if (previous === 0)
    return value === 0
      ? 'same as previous day'
      : `+${number(value)} vs previous day`
  const percentage = ((value - previous) / previous) * 100
  return `${percentage >= 0 ? '+' : ''}${Math.round(percentage)}% vs previous day`
}
export function renderDailyDigest(
  day: string,
  current: DigestMetrics,
  previous: DigestMetrics,
  analytics: AppAnalytics,
  pricing: PricingCheck
) {
  const rows: [string, string, string][] = [
    [
      'New accounts',
      number(current.new_accounts),
      change(current.new_accounts, previous.new_accounts),
    ],
    [
      'Completed registrations',
      number(current.registrations),
      change(current.registrations, previous.registrations),
    ],
    [
      'Trades',
      number(current.buys + current.sells),
      `${number(current.buys)} buys · ${number(current.sells)} sells · ${change(current.buys + current.sells, previous.buys + previous.sells)}`,
    ],
    [
      'Unique traders',
      number(current.traders),
      change(current.traders, previous.traders),
    ],
    [
      'Shares traded',
      number(current.shares_traded),
      'Successful buys and sells',
    ],
    [
      'Trade volume',
      `${number(current.trade_volume)} Sporty Coins`,
      'Buy + sell volume; gifted shares excluded',
    ],
    [
      'Referrals sent',
      analytics.available ? number(analytics.referralsSent) : 'Unavailable',
      'Email invites and referral-link shares',
    ],
    [
      'Referrals redeemed',
      number(current.referrals_redeemed),
      change(current.referrals_redeemed, previous.referrals_redeemed),
    ],
    [
      'Referrals activated',
      number(current.referrals_completed),
      'Referred player completed their first buy',
    ],
    [
      'Recorded daily app opens',
      number(current.daily_open_players),
      'Signed-in players with a recorded first open that day',
    ],
    [
      'Daily shares awarded',
      number(current.daily_shares),
      `${number(current.share_value)} Sporty Coins at award prices`,
    ],
  ]
  if (analytics.available)
    rows.unshift(
      [
        'New app installs / first opens',
        number(analytics.firstOpens),
        `${number(analytics.androidFirstOpens)} Android · ${number(analytics.iosFirstOpens)} iOS`,
      ],
      ['Active app users', number(analytics.activeUsers), 'GA4 active users'],
      ['App sessions', number(analytics.sessions), 'GA4 sessions'],
      [
        'First-trade events',
        number(analytics.firstTradeEvents),
        'GA4 telemetry; successful user trades only',
      ]
    )
  else
    rows.unshift([
      'New app installs / first opens',
      'Unavailable',
      analytics.reason,
    ])
  // Pricing problems lead the email and its subject so they can't be missed.
  const attention: [string, string][] = pricing.available
    ? pricing.issues.map((issue) => [
        issue.kind === 'payout_due'
          ? `${sportName(issue.sport)}: run the season payout`
          : `${sportName(issue.sport)}: prices stale`,
        issue.detail,
      ])
    : [['Pricing check could not run', pricing.reason]]
  if (attention.length === 0)
    rows.unshift([
      'Prices',
      'Up to date',
      'Every active sport repriced in the last 12 hours; no season payout waiting',
    ])
  const text = [
    `Sporty Stocks daily summary — ${day}`,
    '',
    ...(attention.length > 0
      ? [
          'NEEDS ATTENTION',
          ...attention.map(([title, detail]) => `${title}\n${detail}`),
          '',
        ]
      : []),
    ...rows.map(([label, value, detail]) => `${label}: ${value} (${detail})`),
  ].join('\n')
  const html = `<!doctype html><html><body style="margin:0;background:#f2f3f6;color:#0c0e14;font-family:Onest,Arial,sans-serif;font-variant-numeric:tabular-nums"><main style="max-width:640px;margin:24px auto;background:white;padding:32px;border-radius:20px"><p style="color:#5d6270">SPORTY STOCKS · DAILY SUMMARY</p><h1 style="font-size:28px">${day}</h1>${attention.length > 0 ? `<section style="margin:0 0 24px;padding:16px 20px;border:2px solid #0c0e14;border-radius:16px"><p style="margin:0 0 8px;color:#5d6270">NEEDS ATTENTION</p>${attention.map(([title, detail]) => `<p style="margin:8px 0"><strong>${escapeHtml(title)}</strong><br>${escapeHtml(detail)}</p>`).join('')}</section>` : ''}<table style="width:100%;border-collapse:collapse">${rows.map(([label, value, detail]) => `<tr><td style="padding:14px 0;border-bottom:1px solid #e2e4ea">${escapeHtml(label)}<br><small style="color:#5d6270">${escapeHtml(detail)}</small></td><td style="padding:14px 0;border-bottom:1px solid #e2e4ea;text-align:right;font-weight:700">${escapeHtml(value)}</td></tr>`).join('')}</table></main></body></html>`
  const subject = `Sporty Stocks daily summary — ${day}`
  return {
    subject:
      attention.length > 0
        ? `Needs attention: ${attention.map(([title]) => title).join(', ')} · ${subject}`
        : subject,
    html,
    text,
  }
}
function escapeHtml(value: string) {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
}
