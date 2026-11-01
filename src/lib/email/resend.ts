import { Resend } from 'resend'
import { sportName } from '@sporty/brand'

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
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
 * Invite a friend by email (sent from the app's Invite screen via
 * /api/invite/email). Links to the /i/CODE landing page.
 */
export async function sendInviteEmail({
  toEmail,
  inviterName,
  code,
  inviteLink,
  giftShares,
  optOut,
}: {
  toEmail: string
  inviterName: string
  code: string
  inviteLink: string
  giftShares: number
  /** Signed links that stop invite emails to this address (page, one-click). */
  optOut: { page: string; oneClick: string }
}): Promise<{ success: boolean; error?: string }> {
  if (!process.env.RESEND_API_KEY) {
    console.error('RESEND_API_KEY is not set')
    return { success: false, error: 'Email service not configured' }
  }

  const name = escapeHtml(inviterName)
  const link = escapeHtml(inviteLink)
  const safeCode = escapeHtml(code)
  const optOutLink = escapeHtml(optOut.page)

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
        `Don't want invite emails? ${optOut.page}`,
      ].join('\n\n'),
      headers: {
        'List-Unsubscribe': `<${optOut.oneClick}>`,
        'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
      },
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
                <p><a href="${optOutLink}" style="color:#6b7280">Don't email me invites again</a></p>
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
