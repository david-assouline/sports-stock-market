import { Resend } from 'resend'

// Initialize Resend client
const resend = new Resend(process.env.RESEND_API_KEY)

/**
 * Send referral invitation email
 */
export async function sendReferralInvitationEmail(
  toEmail: string,
  referrerName: string,
  referrerEmail: string
): Promise<{ success: boolean; error?: string }> {
  if (!process.env.RESEND_API_KEY) {
    console.error('RESEND_API_KEY is not set')
    return {
      success: false,
      error: 'Email service not configured',
    }
  }

  try {
    // Get the app URL from environment or use localhost as fallback
    const appUrl = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'

    const { error } = await resend.emails.send({
      from: 'Sporty Stocks <referrals@sportystocks.com>',
      to: [toEmail],
      subject: `${referrerName} invited you to join Sporty Stocks!`,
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
              .cta-button:hover {
                background-color: #059669;
              }
              .footer {
                margin-top: 32px;
                padding-top: 24px;
                border-top: 1px solid #e5e5e5;
                font-size: 14px;
                color: #6b7280;
              }
              .highlight {
                background-color: #fef3c7;
                padding: 2px 6px;
                border-radius: 4px;
                font-weight: 500;
              }
            </style>
          </head>
          <body>
            <div class="container">
              <h1>You've been invited to Sporty Stocks! 🏆</h1>

              <p>Hey there!</p>

              <p><strong>${referrerName}</strong> (${referrerEmail}) thinks you'd love Sporty Stocks - the fantasy sports stock market where you can trade your favorite teams like stocks!</p>

              <p>Here's how it works:</p>
              <ul>
                <li>Start with <span class="highlight">$10,000 in play money</span></li>
                <li>Buy and sell shares of NFL, NBA, NHL, and MLB teams</li>
                <li>Team prices move based on real wins and losses</li>
                <li>Compete on the leaderboard with other traders</li>
              </ul>

              <p>Ready to start trading?</p>

              <a href="${appUrl}/sign-up" class="cta-button">Join Sporty Stocks</a>

              <div class="footer">
                <p>If the button doesn't work, copy and paste this link into your browser:</p>
                <p>${appUrl}sign-up</p>
                <p>If you didn't expect this invitation, you can safely ignore this email.</p>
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
    console.error('Error sending referral invitation email:', error)
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to send email',
    }
  }
}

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

    const { error } = await resend.emails.send({
      from: 'Sporty Stocks <referrals@sportystocks.com>',
      to: [toEmail],
      subject: `You earned $${bonusAmount} from your referral! 🎉`,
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
              <h1>Congratulations, ${referrerName}! 🎉</h1>

              <p>Great news! <strong>${referredUserName}</strong> just made their first trade on Sporty Stocks, and you've earned a referral bonus!</p>

              <div class="bonus-amount">$${bonusAmount}</div>

              <p style="text-align: center;">Your bonus has been added to your account balance and is ready to trade!</p>

              <p style="text-align: center;">Keep inviting friends to earn even more bonuses.</p>

              <center>
                <a href="${appUrl}/dashboard" class="cta-button">View Your Dashboard</a>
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
    const { error } = await resend.emails.send({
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
                <strong>${username}</strong> (${email})${page ? ` &mdash; on <code>${page}</code>` : ''}
              </div>
              <div class="message-box">${message}</div>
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
    const { error } = await resend.emails.send({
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
              <h2>New User Signup 🎉</h2>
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
                  <td>$10,000</td>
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
