import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  dailyOddsCredits,
  findOddsQuotaIssues,
  getOddsApiQuota,
  type OddsKeyQuota,
} from '../src/lib/services/odds-api-quota'

const key = (
  name: OddsKeyQuota['name'],
  active: boolean,
  remaining: number | null
): OddsKeyQuota => ({ name, active, remaining, used: null })

test('three sports burn 24 credits a day', () => {
  assert.equal(dailyOddsCredits(3), 24)
  assert.equal(dailyOddsCredits(0), 0)
})

test('the serving key is flagged when it cannot last until the switch', () => {
  // Nov 10: the first key serves days 10-15, six days at 24 a day = 144.
  const now = new Date('2026-11-10T12:00:00Z')
  assert.deepEqual(
    findOddsQuotaIssues(
      [key('ODDS_API_KEY', true, 144), key('ODDS_API_KEY_2', false, 400)],
      3,
      now
    ),
    []
  )
  const low = findOddsQuotaIssues(
    [key('ODDS_API_KEY', true, 143), key('ODDS_API_KEY_2', false, 400)],
    3,
    now
  )
  assert.equal(low.length, 1)
  assert.equal(low[0]?.key, 'ODDS_API_KEY')
  assert.match(low[0]?.detail ?? '', /143 credits left; about 144 needed/)
})

test('the second key serves to the end of the month', () => {
  // Nov 30 is the last day: one day left at 24 a day.
  const issues = findOddsQuotaIssues(
    [key('ODDS_API_KEY', false, 500), key('ODDS_API_KEY_2', true, 23)],
    3,
    new Date('2026-11-30T01:00:00Z')
  )
  assert.deepEqual(
    issues.map((i) => i.key),
    ['ODDS_API_KEY_2']
  )
})

test('the standby key needs a day of credits and a rejected key is raised', () => {
  const issues = findOddsQuotaIssues(
    [
      key('ODDS_API_KEY', true, 400),
      { ...key('ODDS_API_KEY_2', false, null), error: 'HTTP 401' },
    ],
    3,
    new Date('2026-11-02T00:00:00Z')
  )
  assert.equal(issues.length, 1)
  assert.match(issues[0]?.detail ?? '', /HTTP 401/)
  assert.equal(
    findOddsQuotaIssues(
      [key('ODDS_API_KEY', true, 400), key('ODDS_API_KEY_2', false, 10)],
      3,
      new Date('2026-11-02T00:00:00Z')
    ).length,
    1
  )
})

test('the quota check reads headers from the free endpoint and never leaks a key', async () => {
  const saved = [process.env.ODDS_API_KEY, process.env.ODDS_API_KEY_2]
  const previousFetch = globalThis.fetch
  process.env.ODDS_API_KEY = 'first-secret'
  process.env.ODDS_API_KEY_2 = 'second-secret'
  const urls: string[] = []
  globalThis.fetch = async (url) => {
    urls.push(String(url))
    if (String(url).includes('second-secret'))
      return new Response('{"message":"bad key second-secret"}', {
        status: 401,
      })
    return new Response('[]', {
      headers: { 'x-requests-remaining': '321', 'x-requests-used': '179' },
    })
  }
  try {
    const { quotas, issues } = await getOddsApiQuota(
      new Date('2026-11-03T00:00:00Z')
    )
    assert.ok(
      urls.every((u) =>
        u.startsWith('https://api.the-odds-api.com/v4/sports/?')
      )
    )
    assert.deepEqual(quotas[0], {
      name: 'ODDS_API_KEY',
      active: true,
      remaining: 321,
      used: 179,
      error: undefined,
    })
    assert.equal(quotas[1]?.remaining, null)
    assert.equal(quotas[1]?.error, 'HTTP 401')
    assert.ok(!JSON.stringify({ quotas, issues }).includes('secret'))
  } finally {
    globalThis.fetch = previousFetch
    process.env.ODDS_API_KEY = saved[0]
    process.env.ODDS_API_KEY_2 = saved[1]
    if (saved[0] === undefined) delete process.env.ODDS_API_KEY
    if (saved[1] === undefined) delete process.env.ODDS_API_KEY_2
  }
})
