import assert from 'node:assert/strict'
import { test } from 'node:test'
import { loadService } from './helpers/module.mjs'

const ENV = {
  NEXT_PUBLIC_SUPABASE_URL: 'https://fixture.invalid',
  SUPABASE_SERVICE_ROLE_KEY: 'fixture',
}

function route({ user = { id: 'player-1' }, authError, rpcError, env } = {}) {
  const calls = { getUser: [], rpc: [] }
  const client = {
    auth: {
      getUser: async (token) => {
        calls.getUser.push(token)
        return authError
          ? { data: { user: null }, error: { message: authError } }
          : { data: { user }, error: null }
      },
    },
    rpc: async (name, args) => {
      calls.rpc.push(JSON.parse(JSON.stringify({ name, args })))
      return { error: rpcError ? { message: rpcError } : null }
    },
  }
  const service = loadService(
    'src/app/api/account/delete/route.ts',
    {
      '@supabase/supabase-js': { createClient: () => client },
      'next/server': {
        NextResponse: {
          json: (body, init) => ({ body, status: init?.status ?? 200 }),
        },
      },
    },
    { process: { env: env ?? ENV } }
  )
  return { POST: service.POST, calls }
}

const request = (authorization, body) => ({
  headers: { get: (h) => (h === 'authorization' ? authorization : null) },
  json: async () => body,
})

test('no token is refused before any account work', async () => {
  const r = route()
  const res = await r.POST(request(null))
  assert.equal(res.status, 401)
  assert.equal(r.calls.getUser.length, 0)
  assert.equal(r.calls.rpc.length, 0)
})

test('a token Supabase rejects deletes nothing', async () => {
  const r = route({ authError: 'invalid JWT' })
  const res = await r.POST(request('Bearer forged'))
  assert.equal(res.status, 401)
  assert.deepEqual(r.calls.getUser, ['forged'])
  assert.equal(r.calls.rpc.length, 0)
})

test('only the verified caller is deleted, never an id from the body', async () => {
  const r = route({ user: { id: 'player-1' } })
  const res = await r.POST(
    request('Bearer good', { userId: 'someone-else', p_user_id: 'x' })
  )
  assert.equal(res.status, 200)
  assert.equal(res.body.deleted, true)
  assert.deepEqual(r.calls.rpc, [
    { name: 'delete_user_account', args: { p_user_id: 'player-1' } },
  ])
})

test('a failed delete reports 500 with a way to get help', async () => {
  const r = route({ rpcError: 'boom' })
  const res = await r.POST(request('Bearer good'))
  assert.equal(res.status, 500)
  assert.match(res.body.error, /support@sportystocks\.com/)
  assert.doesNotMatch(res.body.error, /boom/)
})

test('missing server configuration fails closed', async () => {
  const r = route({ env: {} })
  const res = await r.POST(request('Bearer good'))
  assert.equal(res.status, 500)
  assert.equal(r.calls.rpc.length, 0)
})
