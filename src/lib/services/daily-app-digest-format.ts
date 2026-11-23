import { palette, sportName } from '@sporty/brand'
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
      /** First-run steps, in order, as GA4 event counts for the period. */
      funnel: FunnelCounts
      timezone: string
      thresholded: boolean
    }
  | { available: false; reason: string }
export interface FunnelCounts {
  signupPrompts: number
  authStarts: number
  /**
   * Email sign-ups told to confirm, and confirmation links that signed in
   * (`auth_result` outcomes). Null when GA4 couldn't break the event down.
   */
  confirmationsRequired: number | null
  emailConfirmations: number | null
  signUps: number
  firstTrades: number
}
// From src/lib/services/pricing-watchdog.ts and odds-api-quota.ts. An
// `odds_credits` issue carries the key's env name in `sport`.
export type PricingCheck =
  | {
      available: true
      issues: {
        sport: string
        kind: 'stale' | 'payout_due' | 'odds_credits'
        detail: string
      }[]
      /** Credits left per Odds API key; absent when no key is configured. */
      oddsCredits?: {
        name: string
        active: boolean
        remaining: number | null
      }[]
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
/**
 * The last full Sunday–Saturday week in Toronto. On a Sunday that's the week
 * that ended at midnight; any other day (a manual send) it's the week before.
 */
export function digestWindow(now = new Date()) {
  const p = torontoParts(now)
  const today = `${p.year}-${p.month}-${p.day}`
  const weekday = new Date(`${today}T12:00:00Z`).getUTCDay()
  const closingSunday = shiftDay(today, -weekday)
  const weekStart = shiftDay(closingSunday, -7)
  const weekEnd = shiftDay(closingSunday, -1)
  return {
    weekStart,
    weekEnd,
    start: midnight(weekStart),
    end: midnight(closingSunday),
    previousStart: midnight(shiftDay(weekStart, -7)),
    // Sunday 11:00 Toronto. UTC cron fires at 15–18 to cover EST/EDT, with an hourly retry.
    due: weekday === 0 && Number(p.hour) >= 11 && Number(p.hour) <= 13,
  }
}
const number = (value: number) =>
  new Intl.NumberFormat('en-CA', { maximumFractionDigits: 2 }).format(value)
function change(value: number, previous: number) {
  if (previous === 0)
    return value === 0
      ? 'same as previous week'
      : `+${number(value)} vs previous week`
  const percentage = ((value - previous) / previous) * 100
  return `${percentage >= 0 ? '+' : ''}${Math.round(percentage)}% vs previous week`
}
export function renderWeeklyDigest(
  week: { weekStart: string; weekEnd: string },
  current: DigestMetrics,
  previous: DigestMetrics,
  analytics: AppAnalytics,
  pricing: PricingCheck
) {
  const period = `${week.weekStart} to ${week.weekEnd}`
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
      'Players who opened the app',
      number(current.daily_open_players),
      'Signed-in players with a recorded app open that week',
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
      ],
      [
        'First-run funnel',
        `${number(analytics.funnel.signUps)} sign-ups`,
        [
          `${number(analytics.firstOpens)} first opens`,
          `${number(analytics.funnel.signupPrompts)} sign-in prompts`,
          `${number(analytics.funnel.authStarts)} sign-ins started`,
          ...(analytics.funnel.confirmationsRequired === null ||
          analytics.funnel.emailConfirmations === null
            ? []
            : [
                `${number(analytics.funnel.confirmationsRequired)} confirmation emails`,
                `${number(analytics.funnel.emailConfirmations)} confirmed`,
              ]),
          `${number(analytics.funnel.signUps)} sign-ups`,
          `${number(analytics.funnel.firstTrades)} first trades`,
        ].join(' → '),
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
        issue.kind === 'odds_credits'
          ? `${issue.sport}: Odds API credits low`
          : issue.kind === 'payout_due'
            ? `${sportName(issue.sport)}: run the season payout`
            : `${sportName(issue.sport)}: prices stale`,
        issue.detail,
      ])
    : [['Pricing check could not run', pricing.reason]]
  const priceProblems = pricing.available
    ? pricing.issues.some((issue) => issue.kind !== 'odds_credits')
    : true
  if (!priceProblems)
    rows.unshift([
      'Prices',
      'Up to date',
      'Every active sport repriced in the last 12 hours; no season payout waiting',
    ])
  if (pricing.available && pricing.oddsCredits?.length)
    rows.push([
      'Odds API credits',
      pricing.oddsCredits
        .map((key) => (key.remaining === null ? '?' : number(key.remaining)))
        .join(' · '),
      pricing.oddsCredits
        .map((key) => `${key.name}${key.active ? ' (serving)' : ''}`)
        .join(' · '),
    ])
  const text = [
    `Sporty Stocks weekly summary — ${period}`,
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
  const subject = `Sporty Stocks weekly summary — ${period}`
  const preheader =
    attention.length > 0
      ? `Needs attention: ${attention.map(([title]) => title).join(', ')}.`
      : `${number(current.buys + current.sells)} trades, ${number(current.new_accounts)} new accounts, prices up to date.`
  // Same layout as the HockeySync daily digest (dark header, stats panel,
  // callout, light footer) in Sporty's tokens: tables and inline styles only,
  // since Outlook ignores <style> and Gmail strips SVG.
  const statRows = rows
    .map(([label, value, detail], i) => {
      const border =
        i === rows.length - 1 ? '' : `border-bottom:1px solid ${C.line};`
      return `<tr>
        <td style="font-family:${FONT}; font-size:14px; color:${C.text}; padding:13px 8px 13px 0; ${border} text-align:left; vertical-align:top;">${escapeHtml(label)}<div style="margin-top:2px; font-size:12px; line-height:1.5; color:${C.text3};">${escapeHtml(detail)}</div></td>
        <td style="font-family:${FONT}; font-size:15px; font-weight:700; color:${C.text}; padding:13px 0 13px 8px; ${border} text-align:right; vertical-align:top; white-space:nowrap; ${TNUM}">${escapeHtml(value)}</td>
      </tr>`
    })
    .join('')
  const callout =
    attention.length === 0
      ? ''
      : `${sectionLabel('Needs attention')}
<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="margin:0 0 26px;">
  <tr><td bgcolor="${C.lossSoft}" style="border-left:4px solid ${C.loss}; border-radius:0 6px 6px 0; padding:14px 16px; font-family:${FONT}; font-size:14px; line-height:1.55; color:${C.text};">${attention
    .map(
      ([title, detail], i) =>
        `<div style="${i === 0 ? '' : 'margin-top:12px;'}"><strong style="color:${C.loss};">${escapeHtml(title)}</strong><br>${escapeHtml(detail)}</div>`
    )
    .join('')}</td></tr>
</table>`
  const body = `${callout}
${sectionLabel('App activity')}
<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="margin:0 0 26px;">
  <tr><td bgcolor="${C.surface}" style="border:1px solid ${C.line}; border-radius:8px; padding:4px 20px;">
    <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%">${statRows}</table>
  </td></tr>
</table>
<table role="presentation" cellpadding="0" cellspacing="0" border="0" align="center" style="margin:28px auto 8px;">
  <tr><td bgcolor="${C.ink}" style="border-radius:6px;">
    <a href="${SITE}/admin" style="display:inline-block; padding:13px 32px; font-family:${FONT}; font-size:15px; font-weight:600; color:${C.onInk}; text-decoration:none; border-radius:6px;">Open admin</a>
  </td></tr>
</table>`
  const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<meta name="color-scheme" content="light" />
<title>${escapeHtml(subject)}</title>
<link href="https://fonts.googleapis.com/css2?family=Onest:wght@400;600;700&family=Martian+Mono:wght@500&display=swap" rel="stylesheet" />
</head>
<body style="margin:0; padding:0; background-color:${C.surface}; -webkit-text-size-adjust:100%;">
  <div style="display:none; max-height:0; overflow:hidden; mso-hide:all;">${escapeHtml(preheader)}${'&nbsp;&zwnj;'.repeat(9)}</div>
  <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" bgcolor="${C.surface}">
    <tr><td align="center" style="padding:28px 12px;">
      <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="600" style="width:600px; max-width:100%;">
        <tr><td bgcolor="${C.bg}" style="border:1px solid ${C.line}; border-radius:10px; overflow:hidden;">
          <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%">
            <tr><td bgcolor="${C.ink}" align="center" style="padding:28px 24px;">
              <table role="presentation" cellpadding="0" cellspacing="0" border="0" align="center"><tr>
                <td style="padding-right:8px; vertical-align:middle;"><img src="${SITE}/assets/green-logo.png" width="30" height="30" alt="Sporty Stocks" style="display:block; border:0;" /></td>
                <td style="font-family:${FONT}; font-size:20px; font-weight:700; color:${C.onInk}; letter-spacing:-0.3px; vertical-align:middle;">Sporty Stocks</td>
              </tr></table>
              <div style="margin-top:6px; font-family:${MONO}; font-size:11px; font-weight:500; text-transform:uppercase; letter-spacing:1.2px; color:${C.text3};">Weekly summary</div>
              <div style="margin-top:4px; font-family:${FONT}; font-size:14px; color:${C.onInk}; ${TNUM}">${escapeHtml(period)}</div>
            </td></tr>
            <tr><td style="padding:32px 32px 28px;">${body}</td></tr>
            <tr><td bgcolor="${C.surface}" align="center" style="border-top:1px solid ${C.line}; padding:22px 32px; border-radius:0 0 9px 9px;">
              <div style="font-family:${FONT}; font-size:11px; line-height:1.6; color:${C.text3};">This is an automated digest. Please do not reply to this email.<br/>&copy; ${week.weekEnd.slice(0, 4)} Sporty Stocks &middot; <a href="${SITE}" style="color:${C.text3}; text-decoration:none;">sportystocks.com</a></div>
            </td></tr>
          </table>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>
`
  return {
    subject:
      attention.length > 0
        ? `Needs attention: ${attention.map(([title]) => title).join(', ')} · ${subject}`
        : subject,
    html,
    text,
  }
}
const C = palette.light
const SITE = 'https://sportystocks.com'
const FONT =
  "Onest, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif"
const MONO = "'Martian Mono', ui-monospace, Menlo, Consolas, monospace"
const TNUM = "font-variant-numeric:tabular-nums; font-feature-settings:'tnum';"
/** Small caps overline above a panel, as in the HockeySync digest. */
function sectionLabel(text: string) {
  return `<div style="margin:0 0 12px; font-family:${MONO}; font-size:11px; font-weight:500; text-transform:uppercase; letter-spacing:1px; color:${C.text3};">${escapeHtml(text)}</div>`
}
function escapeHtml(value: string) {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
}
