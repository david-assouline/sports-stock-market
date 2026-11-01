import assert from 'node:assert/strict'
import { generateKeyPairSync } from 'node:crypto'
import { test } from 'node:test'
import { getAppAnalytics } from '../src/lib/services/app-analytics-report'

const { privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 })
const credentials = JSON.stringify({
  client_email: 'test@example.com',
  private_key: privateKey.export({ type: 'pkcs8', format: 'pem' }),
})

test('GA4 reader filters native platforms, aggregates first opens and surfaces unavailable access', async () => {
  const originalFetch = globalThis.fetch
  const oldKey = process.env.GA4_SERVICE_ACCOUNT_JSON
  process.env.GA4_SERVICE_ACCOUNT_JSON = credentials
  try {
    let fail = false
    let failOutcomes = false
    globalThis.fetch = async (url, options) => {
      if (String(url).includes('oauth2'))
        return Response.json({ access_token: 'unit-test-token' })
      if (fail)
        return Response.json(
          { error: { message: 'sensitive provider body must not leak' } },
          { status: 403 }
        )
      const request = JSON.parse(String(options?.body))
      const [platforms, ...extra] = request.dimensionFilter.andGroup
        ?.expressions ?? [request.dimensionFilter]
      assert.deepEqual(platforms.filter.inListFilter.values, ['Android', 'iOS'])
      assert.equal(request.dateRanges[0].startDate, '2026-10-06')
      if (request.dimensions?.[0]?.name === 'customEvent:outcome') {
        assert.equal(extra[0].filter.stringFilter.value, 'auth_result')
        if (failOutcomes) return Response.json({}, { status: 400 })
        return Response.json({
          rows: [
            {
              dimensionValues: [{ value: 'confirmation_required' }],
              metricValues: [{ value: '3' }],
            },
            {
              dimensionValues: [{ value: 'confirmed' }],
              metricValues: [{ value: '2' }],
            },
            {
              dimensionValues: [{ value: 'success' }],
              metricValues: [{ value: '9' }],
            },
          ],
        })
      }
      if (!request.dimensions)
        return Response.json({
          rows: [{ metricValues: [{ value: '12' }, { value: '20' }] }],
        })
      return Response.json({
        metadata: { timeZone: 'America/Toronto', subjectToThresholding: true },
        rows: [
          {
            dimensionValues: [{ value: 'first_open' }, { value: 'Android' }],
            metricValues: [{ value: '7' }],
          },
          {
            dimensionValues: [{ value: 'first_open' }, { value: 'iOS' }],
            metricValues: [{ value: '2' }],
          },
          {
            dimensionValues: [{ value: 'first_trade' }, { value: 'Android' }],
            metricValues: [{ value: '3' }],
          },
          {
            dimensionValues: [{ value: 'invite_shared' }, { value: 'Android' }],
            metricValues: [{ value: '4' }],
          },
          {
            dimensionValues: [{ value: 'invite_shared' }, { value: 'iOS' }],
            metricValues: [{ value: '2' }],
          },
          {
            dimensionValues: [{ value: 'signup_prompted' }, { value: 'iOS' }],
            metricValues: [{ value: '5' }],
          },
          {
            dimensionValues: [{ value: 'sign_up' }, { value: 'Android' }],
            metricValues: [{ value: '2' }],
          },
        ],
      })
    }
    const result = await getAppAnalytics('2026-10-06')
    assert.equal(result.available, true)
    if (result.available) {
      assert.equal(result.firstOpens, 9)
      assert.equal(result.androidFirstOpens, 7)
      assert.equal(result.iosFirstOpens, 2)
      assert.equal(result.activeUsers, 12)
      assert.equal(result.sessions, 20)
      assert.equal(result.firstTradeEvents, 3)
      assert.equal(result.referralsSent, 6)
      assert.deepEqual(result.funnel, {
        signupPrompts: 5,
        authStarts: 0,
        confirmationsRequired: 3,
        emailConfirmations: 2,
        signUps: 2,
        firstTrades: 3,
      })
      assert.equal(result.thresholded, true)
    }
    // A failing outcome breakdown drops only those two counts.
    failOutcomes = true
    const partial = await getAppAnalytics('2026-10-06')
    assert.equal(partial.available, true)
    if (partial.available) {
      assert.equal(partial.funnel.confirmationsRequired, null)
      assert.equal(partial.funnel.emailConfirmations, null)
      assert.equal(partial.firstOpens, 9)
    }
    fail = true
    const unavailable = await getAppAnalytics('2026-10-06')
    assert.equal(unavailable.available, false)
    assert.ok(!JSON.stringify(unavailable).includes('sensitive provider body'))
    assert.ok(!JSON.stringify(unavailable).includes('unit-test-token'))
  } finally {
    globalThis.fetch = originalFetch
    if (oldKey === undefined) delete process.env.GA4_SERVICE_ACCOUNT_JSON
    else process.env.GA4_SERVICE_ACCOUNT_JSON = oldKey
  }
})
test('missing GA4 credentials produce unavailable instead of fabricated zero metrics', async () => {
  const oldKey = process.env.GA4_SERVICE_ACCOUNT_JSON
  delete process.env.GA4_SERVICE_ACCOUNT_JSON
  try {
    const report = await getAppAnalytics('2026-10-06')
    assert.equal(report.available, false)
    assert.ok(!('firstOpens' in report))
  } finally {
    if (oldKey !== undefined) process.env.GA4_SERVICE_ACCOUNT_JSON = oldKey
  }
})
