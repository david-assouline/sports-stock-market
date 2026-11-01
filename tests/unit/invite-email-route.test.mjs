import assert from 'node:assert/strict'
import { test } from 'node:test'
import { z } from 'zod'
import { loadService } from './helpers/module.mjs'

function route({
  authEmail = 'me@example.com',
  inviter = {
    email: 'me@example.com',
    username: 'player_one',
    referral_code: 'ABCDEF',
  },
  reservationError,
  sendResult = { success: true },
  secret = 'fixture-secret',
} = {}) {
  const calls = { rpc: [], sent: [] }
  const admin = {
    auth: {
      getUser: async (token) =>
        token === 'good'
          ? {
              data: { user: { id: 'player-1', email: authEmail } },
              error: null,
            }
          : { data: { user: null }, error: { message: 'bad' } },
    },
    from: () => ({
      select: () => ({
        eq: () => ({
          maybeSingle: async () => ({ data: inviter, error: null }),
        }),
      }),
    }),
    rpc: async (name, args) => {
      calls.rpc.push(JSON.parse(JSON.stringify({ name, args })))
      return reservationError
        ? { data: null, error: reservationError }
        : { data: 'attempt-1', error: null }
    },
  }
  const service = loadService('src/app/api/invite/email/route.ts', {
    'next/server': {
      NextResponse: {
        json: (body, init) => ({ body, status: init?.status ?? 200 }),
      },
    },
    zod: { z },
    '@/lib/email/resend': {
      sendInviteEmail: async (input) => {
        calls.sent.push(JSON.parse(JSON.stringify(input)))
        return sendResult
      },
    },
    '@/lib/referrals': {
      INVITE_GIFT_SHARES: 25,
      inviteUrl: (code) => `https://sportystocks.com/i/${code}`,
      publicUsername: (u) => u,
      siteUrl: () => 'https://sportystocks.com',
    },
    '@/lib/email/unsubscribe-token': {
      unsubscribeSecret: () => secret,
      inviteOptOutUrls: (base, id) => ({
        page: `${base}/unsubscribe?i=${id}&t=signed`,
        oneClick: `${base}/api/unsubscribe?i=${id}&t=signed`,
      }),
    },
    '@/lib/supabase/admin': { createAdminClient: () => admin },
  })
  return { POST: service.POST, calls }
}

const request = (token, body) => ({
  headers: {
    get: (h) => (h === 'authorization' && token ? `Bearer ${token}` : null),
  },
  json: async () => {
    if (body === undefined) throw new SyntaxError('no body')
    return body
  },
})

test('signed-out and forged callers send nothing', async () => {
  for (const token of [null, 'forged']) {
    const r = route()
    const res = await r.POST(request(token, { email: 'friend@example.com' }))
    assert.equal(res.status, 401)
    assert.equal(r.calls.sent.length, 0)
  }
})

test('a bad address or body is a 400 without reserving a send', async () => {
  for (const body of [undefined, {}, { email: 'not-an-email' }]) {
    const r = route()
    const res = await r.POST(request('good', body))
    assert.equal(res.status, 400)
    assert.equal(r.calls.rpc.length, 0)
    assert.equal(r.calls.sent.length, 0)
  }
})

test('inviting your own address is refused, whatever its case', async () => {
  const r = route()
  const res = await r.POST(request('good', { email: '  ME@Example.com ' }))
  assert.equal(res.status, 400)
  assert.equal(r.calls.sent.length, 0)
})

test('the daily limit answers 429 with its own message and sends nothing', async () => {
  const r = route({
    reservationError: {
      code: 'P0001',
      message: 'You can send 10 invites a day.',
    },
  })
  const res = await r.POST(request('good', { email: 'friend@example.com' }))
  assert.equal(res.status, 429)
  assert.equal(res.body.error, 'You can send 10 invites a day.')
  assert.equal(r.calls.sent.length, 0)
})

test('other database errors stay generic', async () => {
  const r = route({
    reservationError: { code: '42501', message: 'permission denied for table' },
  })
  const res = await r.POST(request('good', { email: 'friend@example.com' }))
  assert.equal(res.status, 500)
  assert.doesNotMatch(res.body.error, /permission/)
})

test('a valid invite reserves for the verified caller and sends the code', async () => {
  const r = route()
  const res = await r.POST(request('good', { email: 'Friend@Example.com' }))
  assert.equal(res.status, 200)
  assert.deepEqual(r.calls.rpc, [
    {
      name: 'reserve_invite_email',
      args: { p_inviter: 'player-1', p_email: 'friend@example.com' },
    },
  ])
  assert.equal(r.calls.sent[0].toEmail, 'friend@example.com')
  assert.equal(r.calls.sent[0].code, 'ABCDEF')
  assert.equal(r.calls.sent[0].inviteLink, 'https://sportystocks.com/i/ABCDEF')
  // The opt-out link names this invite, never the address.
  assert.deepEqual(r.calls.sent[0].optOut, {
    page: 'https://sportystocks.com/unsubscribe?i=attempt-1&t=signed',
    oneClick: 'https://sportystocks.com/api/unsubscribe?i=attempt-1&t=signed',
  })
})

test('no invite email goes out without a way to opt out', async () => {
  const r = route({ secret: null })
  const res = await r.POST(request('good', { email: 'friend@example.com' }))
  assert.equal(res.status, 500)
  assert.equal(r.calls.sent.length, 0)
})
