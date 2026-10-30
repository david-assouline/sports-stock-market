/**
 * Championship payout email: tells each settled player how their season
 * ended. Winners see what their champion shares paid; everyone else learns
 * the season is over and which shares were retired. Rendering only: see
 * src/lib/services/season-payout-emails.ts for selection and sending.
 */

import {
  CURRENCY_NAME,
  formatCoins,
  formatCoinsText,
  sportName,
} from '@sporty/brand'

export interface SeasonPayoutEmailInput {
  sport: string
  /** Short name, e.g. "Brewers". */
  championName: string
  championShares: number
  payoutPerShare: number
  amount: number
  /** Short names of the player's other teams in this sport. */
  retiredTeams: string[]
  /** Page that asks the player to confirm (src/app/unsubscribe). */
  unsubscribeUrl: string
  /** RFC 8058 POST endpoint for the List-Unsubscribe header. */
  oneClickUnsubscribeUrl: string
  appUrl: string
}

export interface SeasonPayoutEmail {
  subject: string
  preheader: string
  html: string
  text: string
  headers: Record<string, string>
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

const INK = '#0C0E14'
const TEXT2 = '#3B404C'
const TEXT3 = '#5D6270'
const SURFACE = '#F2F3F6'
const LINE = '#E2E4EA'
const FONT =
  "Onest, -apple-system, BlinkMacSystemFont, 'Segoe UI', Arial, sans-serif"
const MONO = "'Martian Mono', ui-monospace, Menlo, Consolas, monospace"

const quantity = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 })

/** "Rays", "Rays and Cubs", "Rays, Cubs and Mets". */
function listTeams(names: string[]) {
  if (names.length <= 1) return names.join('')
  return `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`
}

export function renderSeasonPayoutEmail(
  input: SeasonPayoutEmailInput
): SeasonPayoutEmail {
  const sport = sportName(input.sport)
  const won = input.championShares > 0
  const champion = input.championName
  const retired = listTeams(input.retiredTeams)
  const shares = `${quantity.format(input.championShares)} ${champion} ${input.championShares === 1 ? 'share' : 'shares'}`

  const subject = won
    ? `The ${champion} won it all. Your shares paid out ${formatCoinsText(input.amount)}`
    : `${sport} season is over: the ${champion} won the championship`
  const preheader = won
    ? 'Your payout is already in your balance.'
    : `Your ${retired || sport.toLowerCase()} shares were retired.`
  const overline = won ? 'Season payout' : 'Season over'
  const headline = won
    ? `The ${champion} are champions`
    : `The ${champion} won the championship`
  const paragraphs = won
    ? [
        `Your ${shares} paid out ${formatCoinsText(input.payoutPerShare)} each. The coins are already in your balance.`,
        ...(retired
          ? [
              `${sport} season is over, so your ${retired} shares were retired, as every team's are when a season ends.`,
            ]
          : []),
      ]
    : [
        `${sport} season is over, so your ${retired || sport.toLowerCase()} shares were retired, as every team's are when a season ends.`,
      ]
  paragraphs.push(`${sport} trading reopens when next season is priced.`)

  const logo = new URL('/assets/green-logo.png', input.appUrl).toString()
  const openUrl = new URL('/app', input.appUrl).toString()
  const unsubscribe = escapeHtml(input.unsubscribeUrl)

  const text = [
    headline + '.',
    ...(won ? [`${formatCoins(input.amount)} ${CURRENCY_NAME} paid out.`] : []),
    ...paragraphs,
    `Open Sporty Stocks: ${openUrl}`,
    `You're getting this because you held ${sport.toLowerCase()} shares on Sporty Stocks. Unsubscribe: ${input.unsubscribeUrl}`,
  ].join('\n\n')

  const hero = won
    ? `<p style="margin:24px 0 0;font-family:${MONO};font-size:11px;letter-spacing:0.12em;text-transform:uppercase;color:${TEXT3};">${escapeHtml(overline)}</p>
                <p style="margin:8px 0 0;font-size:40px;line-height:1.1;font-weight:800;letter-spacing:-0.045em;font-variant-numeric:tabular-nums;font-feature-settings:'tnum';">${escapeHtml(formatCoins(input.amount))}</p>
                <p style="margin:4px 0 0;font-size:15px;color:${TEXT2};">${escapeHtml(CURRENCY_NAME)}</p>`
    : `<p style="margin:24px 0 0;font-family:${MONO};font-size:11px;letter-spacing:0.12em;text-transform:uppercase;color:${TEXT3};">${escapeHtml(overline)}</p>`

  const html = `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <meta name="color-scheme" content="light">
    <title>${escapeHtml(subject)}</title>
    <link href="https://fonts.googleapis.com/css2?family=Onest:wght@400;600;800&family=Martian+Mono:wght@500&display=swap" rel="stylesheet">
  </head>
  <body style="margin:0;padding:0;background:${SURFACE};color:${INK};font-family:${FONT};">
    <div style="display:none;max-height:0;overflow:hidden;opacity:0;">${escapeHtml(preheader)}</div>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${SURFACE};">
      <tr>
        <td align="center" style="padding:24px 16px;">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#FFFFFF;border-radius:20px;">
            <tr>
              <td style="padding:32px 32px 0;">
                <img src="${escapeHtml(logo)}" width="40" height="40" alt="Sporty Stocks" style="display:block;border:0;">
                ${hero}
              </td>
            </tr>
            <tr>
              <td style="padding:24px 32px 0;">
                <h1 style="margin:0;font-size:26px;line-height:1.2;font-weight:800;letter-spacing:-0.045em;">${escapeHtml(headline)}</h1>
                ${paragraphs.map((p) => `<p style="margin:12px 0 0;font-size:16px;line-height:1.55;color:${TEXT2};font-variant-numeric:tabular-nums;font-feature-settings:'tnum';">${escapeHtml(p)}</p>`).join('\n                ')}
              </td>
            </tr>
            <tr>
              <td style="padding:24px 32px 0;">
                <a href="${escapeHtml(openUrl)}" style="display:block;background:${INK};color:#FFFFFF;text-decoration:none;text-align:center;font-weight:600;font-size:16px;padding:14px 20px;border-radius:16px;">Open Sporty Stocks</a>
              </td>
            </tr>
            <tr>
              <td style="padding:32px 32px 32px;">
                <p style="margin:0;padding-top:20px;border-top:1px solid ${LINE};font-size:13px;line-height:1.5;color:${TEXT3};">You're getting this because you held ${escapeHtml(sport.toLowerCase())} shares on Sporty Stocks. <a href="${unsubscribe}" style="color:${TEXT3};text-decoration:underline;">Unsubscribe</a></p>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>
`

  return {
    subject,
    preheader,
    html,
    text,
    headers: {
      'List-Unsubscribe': `<${input.oneClickUnsubscribeUrl}>`,
      'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
    },
  }
}
