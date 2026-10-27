/**
 * Win-back email for players who signed up on the old website and have never
 * opened the new app. Rendering only: nothing here sends mail. See
 * scripts/win-back-dormant.ts for selection and the dry run.
 */

import { CURRENCY_NAME, formatCoins } from '@sporty/brand'

export const APP_STORE_URL = 'https://apps.apple.com/app/id6818886002'
export const PLAY_STORE_URL =
  'https://play.google.com/store/apps/details?id=com.sportystocks.twa'

export interface WinBackInput {
  teamCount: number
  portfolioValue: number
  /** Page that asks the player to confirm (src/app/unsubscribe). */
  unsubscribeUrl: string
  /** RFC 8058 POST endpoint for the List-Unsubscribe header. */
  oneClickUnsubscribeUrl: string
  appUrl: string
}

export interface WinBackEmail {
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

export function renderWinBackEmail(input: WinBackInput): WinBackEmail {
  const teams = `${input.teamCount} ${input.teamCount === 1 ? 'team' : 'teams'}`
  const are = input.teamCount === 1 ? 'is' : 'are'
  const value = formatCoins(input.portfolioValue, { decimals: 2 })
  const subject = `Your ${teams} ${are} waiting in the new Sporty Stocks app`
  const preheader = 'Free shares are waiting for you in the new app.'
  const logo = new URL('/assets/green-logo.png', input.appUrl).toString()
  const unsubscribe = escapeHtml(input.unsubscribeUrl)

  const text = [
    `Your ${teams} ${are} worth ${value} ${CURRENCY_NAME}.`,
    'Sporty Stocks has a new app. Your portfolio is already in it: sign in with the same account and pick up where you left off.',
    'Free shares are waiting for you in the new app. Open it to claim a free share of a random team, then come back each day for another.',
    `App Store: ${APP_STORE_URL}`,
    `Google Play: ${PLAY_STORE_URL}`,
    `You're getting this because you have a Sporty Stocks account. Unsubscribe: ${input.unsubscribeUrl}`,
  ].join('\n\n')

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
                <p style="margin:24px 0 0;font-family:${MONO};font-size:11px;letter-spacing:0.12em;text-transform:uppercase;color:${TEXT3};">Your portfolio</p>
                <p style="margin:8px 0 0;font-size:40px;line-height:1.1;font-weight:800;letter-spacing:-0.045em;font-variant-numeric:tabular-nums;font-feature-settings:'tnum';">${escapeHtml(value)}</p>
                <p style="margin:4px 0 0;font-size:15px;color:${TEXT2};font-variant-numeric:tabular-nums;font-feature-settings:'tnum';">${escapeHtml(CURRENCY_NAME)} across ${escapeHtml(teams)}</p>
              </td>
            </tr>
            <tr>
              <td style="padding:24px 32px 0;">
                <h1 style="margin:0;font-size:26px;line-height:1.2;font-weight:800;letter-spacing:-0.045em;">Your teams are still in the game</h1>
                <p style="margin:12px 0 0;font-size:16px;line-height:1.55;color:${TEXT2};">Sporty Stocks has a new app. Your portfolio is already in it: sign in with the same account and pick up where you left off.</p>
              </td>
            </tr>
            <tr>
              <td style="padding:20px 32px 0;">
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${SURFACE};border-radius:16px;">
                  <tr>
                    <td style="padding:16px 20px;">
                      <p style="margin:0;font-size:16px;font-weight:600;">Free shares are waiting in the new app</p>
                      <p style="margin:4px 0 0;font-size:15px;line-height:1.5;color:${TEXT2};">Open it to claim a free share of a random team, then come back each day for another.</p>
                    </td>
                  </tr>
                </table>
              </td>
            </tr>
            <tr>
              <td style="padding:24px 32px 0;">
                <a href="${APP_STORE_URL}" style="display:block;background:${INK};color:#FFFFFF;text-decoration:none;text-align:center;font-weight:600;font-size:16px;padding:14px 20px;border-radius:16px;">Download on the App Store</a>
                <a href="${PLAY_STORE_URL}" style="display:block;margin-top:12px;background:#FFFFFF;color:${INK};text-decoration:none;text-align:center;font-weight:600;font-size:16px;padding:13px 20px;border-radius:16px;border:1px solid ${INK};">Get it on Google Play</a>
              </td>
            </tr>
            <tr>
              <td style="padding:32px 32px 32px;">
                <p style="margin:0;padding-top:20px;border-top:1px solid ${LINE};font-size:13px;line-height:1.5;color:${TEXT3};">You're getting this because you have a Sporty Stocks account. <a href="${unsubscribe}" style="color:${TEXT3};text-decoration:underline;">Unsubscribe</a></p>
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
