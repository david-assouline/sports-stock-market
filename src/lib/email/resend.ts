import { Resend } from 'resend'
import { sportName } from '@sporty/brand'

/**
 * Send bonus awarded notification email to referrer
 */
export async function sendBonusAwardedEmail(
  toEmail: string,
  referrerName: string,
  bonusAmount: number,
  referredUserName: string
): Promise<{ success: boolean; error?: string }> {
  if (!process.env.RESEND_API_KEY) {
    console.error('RESEND_API_KEY is not set')
    return {
      success: false,
      error: 'Email service not configured',
    }
  }

  try {
    const appUrl = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'

    const { error } = await new Resend(process.env.RESEND_API_KEY).emails.send({
      from: 'Sporty Stocks <referrals@sportystocks.com>',
      to: [toEmail],
      subject: `You earned ${bonusAmount} Sporty Coins from your referral`,
      html: `
        <!DOCTYPE html>
        <html>
          <head>
            <meta charset="utf-8">
            <meta name="viewport" content="width=device-width, initial-scale=1.0">
            <style>
              body {
                font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Roboto', sans-serif;
                line-height: 1.6;
                color: #333;
                max-width: 600px;
                margin: 0 auto;
                padding: 20px;
              }
              .container {
                background-color: #ffffff;
                border-radius: 8px;
                padding: 40px;
                box-shadow: 0 2px 4px rgba(0,0,0,0.1);
              }
              h1 {
                color: #1a1a1a;
                font-size: 24px;
                margin-bottom: 20px;
              }
              p {
                margin-bottom: 16px;
                color: #4a4a4a;
              }
              .bonus-amount {
                font-size: 48px;
                font-weight: bold;
                color: #10b981;
                text-align: center;
                margin: 32px 0;
              }
              .cta-button {
                display: inline-block;
                background-color: #10b981;
                color: #ffffff;
                text-decoration: none;
                padding: 14px 32px;
                border-radius: 6px;
                font-weight: 600;
                margin: 24px 0;
              }
              .footer {
                margin-top: 32px;
                padding-top: 24px;
                border-top: 1px solid #e5e5e5;
                font-size: 14px;
                color: #6b7280;
              }
            </style>
          </head>
          <body>
            <div class="container">
              <h1>Nice one, ${referrerName}.</h1>

              <p><strong>${referredUserName}</strong> just made their first trade on Sporty Stocks, so your referral bonus is in.</p>

              <div class="bonus-amount">${bonusAmount} SC</div>

              <p style="text-align: center;">Your bonus has been added to your account balance and is ready to trade!</p>

              <p style="text-align: center;">Keep inviting friends to earn even more bonuses.</p>

              <center>
                <a href="${appUrl}/app" class="cta-button">Open Sporty Stocks</a>
              </center>

              <div class="footer">
                <p>Happy trading!</p>
                <p>- The Sporty Stocks Team</p>
              </div>
            </div>
          </body>
        </html>
      `,
    })

    if (error) {
      console.error('Resend error:', error)
      return {
        success: false,
        error: error.message,
      }
    }

    return { success: true }
  } catch (error) {
    console.error('Error sending bonus awarded email:', error)
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to send email',
    }
  }
}

/**
 * Send feedback notification email to admin
 */
export async function sendFeedbackNotification({
  username,
  email,
  message,
  page,
}: {
  username: string
  email: string
  message: string
  page?: string | null
}): Promise<{ success: boolean; error?: string }> {
  if (!process.env.RESEND_API_KEY) {
    console.error('RESEND_API_KEY is not set')
    return { success: false, error: 'Email service not configured' }
  }

  try {
    const { error } = await new Resend(process.env.RESEND_API_KEY).emails.send({
      from: 'Sporty Stocks <notifications@sportystocks.com>',
      to: ['david.raphael.assouline@gmail.com'],
      subject: `New Feedback from ${username}`,
      html: `
        <!DOCTYPE html>
        <html>
          <head>
            <meta charset="utf-8">
            <meta name="viewport" content="width=device-width, initial-scale=1.0">
            <style>
              body {
                font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Roboto', sans-serif;
                line-height: 1.6;
                color: #333;
                max-width: 600px;
                margin: 0 auto;
                padding: 20px;
              }
              .container {
                background-color: #ffffff;
                border-radius: 8px;
                padding: 40px;
                box-shadow: 0 2px 4px rgba(0,0,0,0.1);
              }
              h2 { color: #1a1a1a; font-size: 24px; margin-bottom: 20px; }
              .meta { font-size: 14px; color: #6b7280; margin-bottom: 24px; }
              .message-box {
                background: #f9fafb;
                border: 1px solid #e5e7eb;
                border-radius: 6px;
                padding: 20px;
                white-space: pre-wrap;
                font-size: 15px;
                color: #1a1a1a;
              }
              .footer {
                margin-top: 32px;
                padding-top: 24px;
                border-top: 1px solid #e5e5e5;
                font-size: 14px;
                color: #6b7280;
              }
            </style>
          </head>
          <body>
            <div class="container">
              <h2>New Feedback 💬</h2>
              <div class="meta">
                <strong>${escapeHtml(username)}</strong> (${escapeHtml(email)})${page ? ` &mdash; on <code>${escapeHtml(page)}</code>` : ''}
              </div>
              <div class="message-box">${escapeHtml(message)}</div>
              <div class="footer">
                <p>This is an automated notification from Sporty Stocks.</p>
              </div>
            </div>
          </body>
        </html>
      `,
    })

    if (error) {
      console.error('[RESEND] Error sending feedback notification:', error)
      return { success: false, error: error.message }
    }

    return { success: true }
  } catch (error) {
    console.error('[RESEND] Error sending feedback notification:', error)
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to send email',
    }
  }
}

/**
 * Email the admin about a player report. App Store guideline 1.2 expects
 * reports of objectionable content to be acted on within 24 hours.
 */
export async function sendPlayerReportNotification({
  reporter,
  reportedUsername,
  reportedId,
  reason,
  details,
}: {
  reporter: string
  reportedUsername: string
  reportedId: string
  reason: string
  details?: string | null
}): Promise<{ success: boolean; error?: string }> {
  if (!process.env.RESEND_API_KEY) {
    console.error('RESEND_API_KEY is not set')
    return { success: false, error: 'Email service not configured' }
  }

  try {
    const { error } = await new Resend(process.env.RESEND_API_KEY).emails.send({
      from: 'Sporty Stocks <notifications@sportystocks.com>',
      to: ['david.raphael.assouline@gmail.com'],
      subject: `Player report: ${reportedUsername} (${reason})`,
      html: `
        <!DOCTYPE html>
        <html>
          <body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; line-height: 1.6; color: #1a1a1a; max-width: 600px; margin: 0 auto; padding: 20px;">
            <h2>Player report</h2>
            <p><strong>${escapeHtml(reportedUsername)}</strong> (<code>${escapeHtml(reportedId)}</code>) was reported by <strong>${escapeHtml(reporter)}</strong>.</p>
            <p>Reason: <strong>${escapeHtml(reason)}</strong></p>
            ${details ? `<p style="white-space: pre-wrap; background: #f6f7f9; padding: 16px; border-radius: 6px;">${escapeHtml(details)}</p>` : ''}
            <p style="color: #6b7280; font-size: 14px;">Review within 24 hours. Reports are in the <code>player_reports</code> table; set <code>status</code> to actioned or dismissed when handled.</p>
          </body>
        </html>
      `,
    })

    if (error) {
      console.error('[RESEND] Error sending player report notification:', error)
      return { success: false, error: error.message }
    }

    return { success: true }
  } catch (error) {
    console.error('[RESEND] Error sending player report notification:', error)
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to send email',
    }
  }
}

/**
 * Send notification email to admin when a new user signs up
 */
export async function sendNewUserNotification({
  email,
  username,
  clerkId,
}: {
  email: string
  username?: string
  clerkId: string
}): Promise<{ success: boolean; error?: string }> {
  if (!process.env.RESEND_API_KEY) {
    console.error('RESEND_API_KEY is not set')
    return {
      success: false,
      error: 'Email service not configured',
    }
  }

  try {
    const { error } = await new Resend(process.env.RESEND_API_KEY).emails.send({
      from: 'Sporty Stocks <notifications@sportystocks.com>',
      to: ['david.raphael.assouline@gmail.com'],
      subject: 'New User Signup - Sporty Stocks',
      html: `
        <!DOCTYPE html>
        <html>
          <head>
            <meta charset="utf-8">
            <meta name="viewport" content="width=device-width, initial-scale=1.0">
            <style>
              body {
                font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Roboto', sans-serif;
                line-height: 1.6;
                color: #333;
                max-width: 600px;
                margin: 0 auto;
                padding: 20px;
              }
              .container {
                background-color: #ffffff;
                border-radius: 8px;
                padding: 40px;
                box-shadow: 0 2px 4px rgba(0,0,0,0.1);
              }
              h2 {
                color: #1a1a1a;
                font-size: 24px;
                margin-bottom: 20px;
              }
              p {
                margin-bottom: 16px;
                color: #4a4a4a;
              }
              .info-table {
                width: 100%;
                border-collapse: collapse;
                margin: 20px 0;
              }
              .info-table td {
                padding: 12px;
                border-bottom: 1px solid #e5e5e5;
              }
              .info-table td:first-child {
                font-weight: 600;
                color: #1a1a1a;
                width: 40%;
              }
              .info-table td:last-child {
                color: #4a4a4a;
              }
              .footer {
                margin-top: 32px;
                padding-top: 24px;
                border-top: 1px solid #e5e5e5;
                font-size: 14px;
                color: #6b7280;
              }
            </style>
          </head>
          <body>
            <div class="container">
              <h2>New user signup</h2>
              <p>A new user has signed up for Sporty Stocks:</p>

              <table class="info-table">
                <tr>
                  <td>Email:</td>
                  <td>${email}</td>
                </tr>
                <tr>
                  <td>Username:</td>
                  <td>${username || 'Not provided'}</td>
                </tr>
                <tr>
                  <td>Clerk ID:</td>
                  <td>${clerkId}</td>
                </tr>
                <tr>
                  <td>Starting Balance:</td>
                  <td>1,000 SC</td>
                </tr>
                <tr>
                  <td>Signup Time:</td>
                  <td>${new Date().toLocaleString('en-US', {
                    timeZone: 'America/New_York',
                    dateStyle: 'full',
                    timeStyle: 'long',
                  })}</td>
                </tr>
              </table>

              <div class="footer">
                <p>This is an automated notification from Sporty Stocks.</p>
              </div>
            </div>
          </body>
        </html>
      `,
    })

    if (error) {
      console.error('[RESEND] Error sending new user notification:', error)
      return {
        success: false,
        error: error.message,
      }
    }

    return { success: true }
  } catch (error) {
    console.error('[RESEND] Error sending new user notification:', error)
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to send email',
    }
  }
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

/**
 * Invite a friend by email (sent from the app's Invite screen via
 * /api/invite/email). Links to the /i/CODE landing page.
 */
export async function sendInviteEmail({
  toEmail,
  inviterName,
  code,
  inviteLink,
  giftShares,
}: {
  toEmail: string
  inviterName: string
  code: string
  inviteLink: string
  giftShares: number
}): Promise<{ success: boolean; error?: string }> {
  if (!process.env.RESEND_API_KEY) {
    console.error('RESEND_API_KEY is not set')
    return { success: false, error: 'Email service not configured' }
  }

  const name = escapeHtml(inviterName)
  const link = escapeHtml(inviteLink)
  const safeCode = escapeHtml(code)

  try {
    const { error } = await new Resend(process.env.RESEND_API_KEY).emails.send({
      from: 'Sporty Stocks <referrals@sportystocks.com>',
      to: [toEmail],
      subject: `${inviterName} invited you to Sporty Stocks`,
      text: [
        `${inviterName} invited you to Sporty Stocks.`,
        `You each get ${giftShares} free shares of a random team after your first trade.`,
        `Your invite code: ${code}`,
        `Get the app: ${inviteLink}`,
        `Install the app, then enter the code when you create your account.`,
        `If you didn't expect this invitation, you can ignore this email.`,
      ].join('\n\n'),
      html: `
        <!DOCTYPE html>
        <html>
          <head>
            <meta charset="utf-8">
            <meta name="viewport" content="width=device-width, initial-scale=1.0">
            <style>
              body {
                font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Roboto', sans-serif;
                line-height: 1.6;
                color: #333;
                max-width: 600px;
                margin: 0 auto;
                padding: 20px;
              }
              .container {
                background-color: #ffffff;
                border-radius: 8px;
                padding: 40px;
                box-shadow: 0 2px 4px rgba(0,0,0,0.1);
              }
              h1 {
                color: #1a1a1a;
                font-size: 24px;
                margin-bottom: 20px;
              }
              p {
                margin-bottom: 16px;
                color: #4a4a4a;
              }
              .code {
                font-family: 'SFMono-Regular', Menlo, Consolas, monospace;
                font-size: 36px;
                font-weight: bold;
                letter-spacing: 8px;
                color: #1a1a1a;
                text-align: center;
                background-color: #f2f3f6;
                border-radius: 8px;
                padding: 16px;
                margin: 24px 0;
              }
              .cta-button {
                display: inline-block;
                background-color: #10b981;
                color: #ffffff;
                text-decoration: none;
                padding: 14px 32px;
                border-radius: 6px;
                font-weight: 600;
                margin: 8px 0 24px;
              }
              .footer {
                margin-top: 32px;
                padding-top: 24px;
                border-top: 1px solid #e5e5e5;
                font-size: 14px;
                color: #6b7280;
              }
            </style>
          </head>
          <body>
            <div class="container">
              <h1>${name} invited you to Sporty Stocks</h1>

              <p>Buy shares in your teams. You each get <strong>${giftShares} free shares</strong> of a random team after your first trade.</p>

              <div class="code">${safeCode}</div>

              <p>Install the app, then enter this code when you create your account.</p>

              <a href="${link}" class="cta-button">Get the app</a>

              <div class="footer">
                <p>If the button doesn't work, copy and paste this link into your browser:</p>
                <p>${link}</p>
                <p>If you didn't expect this invitation, you can ignore this email.</p>
              </div>
            </div>
          </body>
        </html>
      `,
    })

    if (error) {
      console.error('[RESEND] Error sending invite email:', error.message)
      return { success: false, error: error.message }
    }

    return { success: true }
  } catch (error) {
    console.error(
      '[RESEND] Error sending invite email:',
      error instanceof Error ? error.message : 'unknown error'
    )
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to send email',
    }
  }
}

export interface PricingAlertSport {
  sport: string
  status: 'failed' | 'market_closed'
  consecutiveRuns: number
  since: string
  detail: string | null
}

/**
 * Tell the owner a sport's prices have stopped updating (see
 * src/lib/services/pricing-health.ts for when this fires), and which sports
 * have recovered since the last alert.
 */
export async function sendPricingAlertEmail({
  alerts,
  recovered,
}: {
  alerts: PricingAlertSport[]
  recovered: string[]
}): Promise<{ success: boolean; error?: string }> {
  if (!process.env.RESEND_API_KEY) {
    console.error('RESEND_API_KEY is not set')
    return { success: false, error: 'Email service not configured' }
  }

  const label = (s: PricingAlertSport) =>
    s.status === 'market_closed' ? 'futures market closed' : 'pricing failing'
  const subject =
    alerts.length > 0
      ? `Prices not updating: ${alerts.map((a) => sportName(a.sport)).join(', ')}`
      : `Prices updating again: ${recovered.map(sportName).join(', ')}`
  const lines = [
    ...alerts.map(
      (a) =>
        `${sportName(a.sport)}: ${label(a)} for ${a.consecutiveRuns} runs in a row (since ${a.since}).${a.detail ? `\n${a.detail}` : ''}`
    ),
    ...recovered.map(
      (sport) => `${sportName(sport)}: prices are updating again.`
    ),
  ]

  try {
    const { error } = await new Resend(process.env.RESEND_API_KEY).emails.send({
      from: 'Sporty Stocks <notifications@sportystocks.com>',
      to: ['david.raphael.assouline@gmail.com'],
      subject,
      text: [
        ...lines,
        'Source: /api/cron/update-prices. State is in the pricing_sport_health table.',
      ].join('\n\n'),
      html: `
        <!DOCTYPE html>
        <html>
          <body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; line-height: 1.6; color: #0c0e14; max-width: 600px; margin: 0 auto; padding: 20px;">
            <h2>${escapeHtml(subject)}</h2>
            ${alerts
              .map(
                (a) => `
              <p><strong>${escapeHtml(sportName(a.sport))}</strong>: ${label(a)} for ${a.consecutiveRuns} runs in a row (since ${escapeHtml(a.since)}).</p>
              ${a.detail ? `<p style="white-space: pre-wrap; background: #f2f3f6; padding: 12px 16px; border-radius: 8px; font-size: 14px;">${escapeHtml(a.detail)}</p>` : ''}`
              )
              .join('')}
            ${recovered
              .map(
                (sport) =>
                  `<p><strong>${escapeHtml(sportName(sport))}</strong>: prices are updating again.</p>`
              )
              .join('')}
            <p style="color: #5d6270; font-size: 14px;">Source: <code>/api/cron/update-prices</code>. State is in the <code>pricing_sport_health</code> table. While a sport is still failing this repeats at most once a day.</p>
          </body>
        </html>
      `,
    })

    if (error) {
      console.error('[RESEND] Error sending pricing alert:', error.message)
      return { success: false, error: error.message }
    }

    return { success: true }
  } catch (error) {
    console.error(
      '[RESEND] Error sending pricing alert:',
      error instanceof Error ? error.message : 'unknown error'
    )
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to send email',
    }
  }
}
