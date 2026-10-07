import { createSign } from 'node:crypto'
import { z } from 'zod'
import type { AppAnalytics } from './daily-app-digest-format'

const accountSchema = z.object({
  client_email: z.email(),
  private_key: z.string().min(20),
})
const reportSchema = z.object({
  rows: z
    .array(
      z.object({
        dimensionValues: z.array(z.object({ value: z.string() })).optional(),
        metricValues: z.array(z.object({ value: z.string() })),
      })
    )
    .optional(),
  metadata: z
    .object({
      timeZone: z.string().optional(),
      subjectToThresholding: z.boolean().optional(),
    })
    .optional(),
})
const base64 = (value: unknown) =>
  Buffer.from(JSON.stringify(value)).toString('base64url')
export async function getAppAnalytics(day: string): Promise<AppAnalytics> {
  if (!process.env.GA4_SERVICE_ACCOUNT_JSON)
    return {
      available: false,
      reason: 'GA4 reporting credentials are not configured.',
    }
  try {
    const account = accountSchema.parse(
      JSON.parse(process.env.GA4_SERVICE_ACCOUNT_JSON)
    )
    const now = Math.floor(Date.now() / 1000)
    const input = `${base64({ alg: 'RS256', typ: 'JWT' })}.${base64({ iss: account.client_email, scope: 'https://www.googleapis.com/auth/analytics.readonly', aud: 'https://oauth2.googleapis.com/token', iat: now, exp: now + 3600 })}`
    const signer = createSign('RSA-SHA256')
    signer.update(input)
    const assertion = `${input}.${signer.sign(account.private_key, 'base64url')}`
    const tokenResponse = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
        assertion,
      }),
      signal: AbortSignal.timeout(12000),
      cache: 'no-store',
    })
    if (!tokenResponse.ok) throw new Error('GA4 authentication failed.')
    const token = z
      .object({ access_token: z.string() })
      .parse(await tokenResponse.json())
    const property = process.env.GA4_PROPERTY_ID ?? '557174592'
    if (!/^\d+$/.test(property)) throw new Error('Invalid GA4 property.')
    const request = async (body: object) => {
      const response = await fetch(
        `https://analyticsdata.googleapis.com/v1beta/properties/${property}:runReport`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token.access_token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            dateRanges: [{ startDate: day, endDate: day }],
            dimensionFilter: {
              filter: {
                fieldName: 'platform',
                inListFilter: { values: ['Android', 'iOS'] },
              },
            },
            ...body,
          }),
          signal: AbortSignal.timeout(12000),
          cache: 'no-store',
        }
      )
      if (!response.ok)
        throw new Error(
          `GA4 reporting unavailable (HTTP ${response.status}); check API enablement and property Reader access.`
        )
      return reportSchema.parse(await response.json())
    }
    const [events, activity] = await Promise.all([
      request({
        dimensions: [{ name: 'eventName' }, { name: 'platform' }],
        metrics: [{ name: 'eventCount' }],
        limit: 10000,
      }),
      request({ metrics: [{ name: 'activeUsers' }, { name: 'sessions' }] }),
    ])
    const metric = (value?: string) => {
      const n = Number(value ?? 0)
      if (!Number.isFinite(n) || n < 0) throw new Error('Invalid GA4 metric.')
      return n
    }
    let androidFirstOpens = 0,
      iosFirstOpens = 0,
      firstTradeEvents = 0,
      referralsSent = 0
    for (const row of events.rows ?? []) {
      const [event, platform] = row.dimensionValues ?? []
      const value = metric(row.metricValues[0]?.value)
      if (event?.value === 'first_open' && platform?.value === 'Android')
        androidFirstOpens += value
      if (event?.value === 'first_open' && platform?.value === 'iOS')
        iosFirstOpens += value
      if (event?.value === 'first_trade') firstTradeEvents += value
      if (event?.value === 'invite_shared') referralsSent += value
    }
    return {
      available: true,
      firstOpens: androidFirstOpens + iosFirstOpens,
      androidFirstOpens,
      iosFirstOpens,
      firstTradeEvents,
      referralsSent,
      activeUsers: metric(activity.rows?.[0]?.metricValues[0]?.value),
      sessions: metric(activity.rows?.[0]?.metricValues[1]?.value),
      timezone: events.metadata?.timeZone ?? 'property timezone',
      thresholded: Boolean(
        events.metadata?.subjectToThresholding ||
        activity.metadata?.subjectToThresholding
      ),
    }
  } catch (error) {
    // Never include Google response bodies, credentials or JWTs in email/logs.
    return {
      available: false,
      reason:
        error instanceof Error &&
        error.message.startsWith('GA4 reporting unavailable')
          ? error.message
          : 'GA4 authentication or reporting failed; check server configuration.',
    }
  }
}
