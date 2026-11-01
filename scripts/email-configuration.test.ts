import assert from 'node:assert/strict'
import { test } from 'node:test'

test('email module loads without a key and every send fails explicitly without network access', async () => {
  const previousKey = process.env.RESEND_API_KEY
  const previousFetch = globalThis.fetch
  delete process.env.RESEND_API_KEY
  let requests = 0
  globalThis.fetch = async () => {
    requests++
    throw new Error('Unexpected email request')
  }
  try {
    const email = await import('../src/lib/email/resend')
    const results = await Promise.all([
      email.sendFeedbackNotification({
        username: 'Player',
        email: 'player@example.com',
        message: 'Test',
      }),
      email.sendPlayerReportNotification({
        reporter: 'Player',
        reportedUsername: 'Friend',
        reportedId: 'test',
        reason: 'Test',
      }),
      email.sendInviteEmail({
        toEmail: 'recipient@example.com',
        inviterName: 'Player',
        code: 'ABCDEF',
        inviteLink: 'https://example.com/i/ABCDEF',
        giftShares: 25,
        optOut: {
          page: 'https://example.com/unsubscribe?i=x&t=y',
          oneClick: 'https://example.com/api/unsubscribe?i=x&t=y',
        },
      }),
      email.sendPricingAlertEmail({
        alerts: [
          {
            sport: 'MLB',
            status: 'failed',
            consecutiveRuns: 2,
            since: '2026-10-20T00:00:00Z',
            detail: null,
          },
        ],
        recovered: [],
      }),
    ])
    for (const result of results)
      assert.deepEqual(result, {
        success: false,
        error: 'Email service not configured',
      })
    assert.equal(requests, 0)
  } finally {
    globalThis.fetch = previousFetch
    if (previousKey === undefined) delete process.env.RESEND_API_KEY
    else process.env.RESEND_API_KEY = previousKey
  }
})
