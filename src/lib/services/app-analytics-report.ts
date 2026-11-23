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
// A ReportError's message is safe to show in the email: it names the failing
// step, never a key or a Google response body.
class ReportError extends Error {}

/**
 * The key file as pasted into Vercel. Accepts the raw JSON, JSON that was
 * stringified a second time, or base64 of the JSON, and a private key whose
 * newlines arrived as a literal backslash-n.
 */
function readAccount(raw: string) {
  const attempts = [raw.trim(), Buffer.from(raw.trim(), 'base64').toString()]
  for (const text of attempts) {
    try {
      let value: unknown = JSON.parse(text)
      if (typeof value === 'string') value = JSON.parse(value)
      const account = accountSchema.safeParse(value)
      if (account.success)
        return {
          ...account.data,
          private_key: account.data.private_key.replace(/\\n/g, '\n'),
        }
    } catch {
      // Try the next encoding.
    }
  }
  throw new ReportError(
    'GA4 key in GA4_SERVICE_ACCOUNT_JSON could not be read as a service account JSON file.'
  )
}
/** GA4 counts for the inclusive date range, in the property's timezone. */
export async function getAppAnalytics(
  startDate: string,
  endDate = startDate
): Promise<AppAnalytics> {
  if (!process.env.GA4_SERVICE_ACCOUNT_JSON)
    return {
      available: false,
      reason: 'GA4 reporting credentials are not configured.',
    }
  try {
    const account = readAccount(process.env.GA4_SERVICE_ACCOUNT_JSON)
    const now = Math.floor(Date.now() / 1000)
    const input = `${base64({ alg: 'RS256', typ: 'JWT' })}.${base64({ iss: account.client_email, scope: 'https://www.googleapis.com/auth/analytics.readonly', aud: 'https://oauth2.googleapis.com/token', iat: now, exp: now + 3600 })}`
    const signer = createSign('RSA-SHA256')
    signer.update(input)
    let signature: string
    try {
      signature = signer.sign(account.private_key, 'base64url')
    } catch {
      throw new ReportError(
        'GA4 private key in GA4_SERVICE_ACCOUNT_JSON is not a valid PEM key.'
      )
    }
    const assertion = `${input}.${signature}`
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
    if (!tokenResponse.ok) {
      // Google's error code (e.g. invalid_grant) says why; it holds no secret.
      const body = z
        .object({ error: z.string().max(60) })
        .safeParse(await tokenResponse.json().catch(() => null))
      throw new ReportError(
        `Google rejected the GA4 service account (HTTP ${tokenResponse.status}${body.success ? `, ${body.data.error}` : ''}); the key may be deleted or disabled.`
      )
    }
    const token = z
      .object({ access_token: z.string() })
      .parse(await tokenResponse.json())
    const property = process.env.GA4_PROPERTY_ID ?? '557174592'
    if (!/^\d+$/.test(property)) throw new Error('Invalid GA4 property.')
    const nativePlatforms = {
      filter: {
        fieldName: 'platform',
        inListFilter: { values: ['Android', 'iOS'] },
      },
    }
    const request = async (body: object, filters: object[] = []) => {
      const response = await fetch(
        `https://analyticsdata.googleapis.com/v1beta/properties/${property}:runReport`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token.access_token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            dateRanges: [{ startDate, endDate }],
            dimensionFilter: filters.length
              ? { andGroup: { expressions: [nativePlatforms, ...filters] } }
              : nativePlatforms,
            ...body,
          }),
          signal: AbortSignal.timeout(12000),
          cache: 'no-store',
        }
      )
      if (!response.ok)
        throw new ReportError(
          `GA4 reporting unavailable (HTTP ${response.status}); check API enablement and property Reader access.`
        )
      return reportSchema.parse(await response.json())
    }
    const [events, activity, authOutcomes] = await Promise.all([
      request({
        dimensions: [{ name: 'eventName' }, { name: 'platform' }],
        metrics: [{ name: 'eventCount' }],
        limit: 10000,
      }),
      request({ metrics: [{ name: 'activeUsers' }, { name: 'sessions' }] }),
      // `outcome` is a custom dimension (registered 2026-10-31). If GA4 can't
      // serve it, the rest of the report still goes out without these counts.
      request(
        {
          dimensions: [{ name: 'customEvent:outcome' }],
          metrics: [{ name: 'eventCount' }],
        },
        [
          {
            filter: {
              fieldName: 'eventName',
              stringFilter: { value: 'auth_result' },
            },
          },
        ]
      ).catch(() => null),
    ])
    const metric = (value?: string) => {
      const n = Number(value ?? 0)
      if (!Number.isFinite(n) || n < 0) throw new Error('Invalid GA4 metric.')
      return n
    }
    let androidFirstOpens = 0,
      iosFirstOpens = 0,
      firstTradeEvents = 0,
      referralsSent = 0,
      signupPrompts = 0,
      authStarts = 0,
      signUps = 0
    for (const row of events.rows ?? []) {
      const [event, platform] = row.dimensionValues ?? []
      const value = metric(row.metricValues[0]?.value)
      if (event?.value === 'first_open' && platform?.value === 'Android')
        androidFirstOpens += value
      if (event?.value === 'first_open' && platform?.value === 'iOS')
        iosFirstOpens += value
      if (event?.value === 'first_trade') firstTradeEvents += value
      if (event?.value === 'invite_shared') referralsSent += value
      if (event?.value === 'signup_prompted') signupPrompts += value
      if (event?.value === 'auth_started') authStarts += value
      if (event?.value === 'sign_up') signUps += value
    }
    const outcomeCount = (outcome: string) =>
      authOutcomes
        ? (authOutcomes.rows ?? [])
            .filter((row) => row.dimensionValues?.[0]?.value === outcome)
            .reduce((sum, row) => sum + metric(row.metricValues[0]?.value), 0)
        : null
    return {
      available: true,
      firstOpens: androidFirstOpens + iosFirstOpens,
      androidFirstOpens,
      iosFirstOpens,
      firstTradeEvents,
      referralsSent,
      funnel: {
        signupPrompts,
        authStarts,
        confirmationsRequired: outcomeCount('confirmation_required'),
        emailConfirmations: outcomeCount('confirmed'),
        signUps,
        firstTrades: firstTradeEvents,
      },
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
        error instanceof ReportError
          ? error.message
          : 'GA4 authentication or reporting failed; check server configuration.',
    }
  }
}
