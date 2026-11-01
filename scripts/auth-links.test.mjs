import assert from 'node:assert/strict'
import { test } from 'node:test'
import { parseAuthLink } from '../apps/mobile/src/lib/auth-links.ts'
import {
  authDestination,
  completedAuthDestination,
} from '../apps/mobile/src/lib/auth-navigation.ts'

test('successful confirmation waits for its session and honors onboarding', () => {
  const state = {
    completedUserId: 'new-player',
    sessionUserId: undefined,
    recovery: false,
    recovering: false,
    onboarded: null,
  }
  assert.equal(completedAuthDestination(state), null)
  assert.equal(
    completedAuthDestination({ ...state, sessionUserId: 'old-player' }),
    null
  )
  assert.equal(
    completedAuthDestination({ ...state, sessionUserId: 'new-player' }),
    '/account-loading'
  )
  assert.equal(
    completedAuthDestination({
      ...state,
      sessionUserId: 'new-player',
      onboarded: false,
    }),
    '/onboarding'
  )
  assert.equal(
    completedAuthDestination({
      ...state,
      sessionUserId: 'new-player',
      onboarded: true,
    }),
    '/(tabs)'
  )
})

test('successful recovery waits for the recovery guard before navigating', () => {
  const state = {
    completedUserId: 'player',
    sessionUserId: 'player',
    recovery: true,
    recovering: false,
    onboarded: true,
  }
  assert.equal(completedAuthDestination(state), null)
  assert.equal(
    completedAuthDestination({ ...state, recovering: true }),
    '/reset-password'
  )
})

test('callback error exit sends signed-out players to an accessible sign-in screen', () => {
  assert.equal(
    authDestination({ signedIn: false, recovering: false, onboarded: null }),
    '/sign-in'
  )
  assert.equal(
    authDestination({ signedIn: true, recovering: false, onboarded: true }),
    '/(tabs)'
  )
  assert.equal(
    authDestination({ signedIn: true, recovering: false, onboarded: false }),
    '/onboarding'
  )
  assert.equal(
    authDestination({ signedIn: true, recovering: false, onboarded: null }),
    '/account-loading'
  )
})

test('callback exits keep recovery sessions out of gameplay', () => {
  assert.equal(
    authDestination({ signedIn: true, recovering: true, onboarded: true }),
    '/reset-password'
  )
})

test('used confirmation links explain that normal sign-in can still work', () => {
  assert.throws(
    () => parseAuthLink('sportystocks://auth/callback#error_code=otp_expired'),
    /already used.*sign in/
  )
})

test('native and Expo email callbacks preserve PKCE flow identifiers', () => {
  for (const base of [
    'sportystocks://auth/callback',
    'exp://127.0.0.1:8081/--/auth/callback',
    'exps://example.test/--/auth/callback',
  ]) {
    assert.deepEqual(
      parseAuthLink(`${base}?code=one%2Btwo&sb_flow_id=request-1`),
      { kind: 'code', code: 'one+two', flowId: 'request-1' }
    )
  }
})
test('confirmation and recovery payloads are distinguished', () => {
  assert.deepEqual(
    parseAuthLink('sportystocks://auth/callback?token_hash=hash&type=signup'),
    { kind: 'otp', tokenHash: 'hash', type: 'signup' }
  )
  assert.deepEqual(
    parseAuthLink('sportystocks://auth/callback?token_hash=hash&type=recovery'),
    { kind: 'otp', tokenHash: 'hash', type: 'recovery' }
  )
})
test('links carrying raw session tokens are refused (login CSRF)', () => {
  for (const url of [
    'sportystocks://auth/callback#access_token=access&refresh_token=refresh&type=recovery',
    'sportystocks://auth/callback?access_token=access&refresh_token=refresh',
  ])
    assert.throws(() => parseAuthLink(url), /incomplete/)
})
test('untrusted, incomplete and expired links do not authenticate', () => {
  for (const url of [
    'https://evil.test/auth/callback?code=a',
    'sportystocks://trade?code=a',
    'sportystocks://auth/callback?access_token=a',
    'sportystocks://auth/callback?error_code=otp_expired',
    'sportystocks://auth/callback?token_hash=a&type=invite',
  ])
    assert.throws(() => parseAuthLink(url))
})

// Run the actual callback adapter with a fake SDK; no live credentials required.
const { readFileSync } = await import('node:fs')
const { default: vm } = await import('node:vm')
const { default: ts } = await import('typescript')
const exports = {}
const source = readFileSync(
  new URL('../apps/mobile/src/lib/auth-callback.ts', import.meta.url),
  'utf8'
)
vm.runInNewContext(
  ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS },
  }).outputText,
  {
    exports,
    require: (name) => {
      assert.equal(name, './auth-links')
      return { parseAuthLink }
    },
  }
)

test('duplicate callback delivery exchanges one-use code once; sign-out clears it', async () => {
  let calls = 0
  const auth = {
    exchangeCodeForSession: async (code, options) => {
      calls++
      assert.equal(code, 'one-use')
      assert.equal(options.flowId, 'flow-1')
      return {
        data: { session: { user: { id: 'player' } }, redirectType: 'recovery' },
        error: null,
      }
    },
  }
  const handler = exports.createAuthLinkCompleter(auth)
  const url = 'sportystocks://auth/callback?code=one-use&sb_flow_id=flow-1'
  const [a, b] = await Promise.all([
    handler.complete(url),
    handler.complete(url),
  ])
  assert.equal(calls, 1)
  assert.equal(a.recovery, true)
  assert.equal(b.recovery, true)
  handler.clear()
  await handler.complete(url)
  assert.equal(calls, 2)
})
test('confirmation stays outside recovery, a recovery link stays inside it', async () => {
  let sessionsSet = 0
  const handler = exports.createAuthLinkCompleter({
    verifyOtp: async () => ({
      data: { session: { user: { id: 'player' } } },
      error: null,
    }),
    setSession: async () => {
      sessionsSet++
      return { data: { session: { user: { id: 'attacker' } } }, error: null }
    },
  })
  assert.equal(
    (
      await handler.complete(
        'sportystocks://auth/callback?token_hash=hash&type=signup'
      )
    ).recovery,
    false
  )
  assert.equal(
    (
      await handler.complete(
        'sportystocks://auth/callback?token_hash=hash&type=recovery'
      )
    ).recovery,
    true
  )
  await assert.rejects(
    handler.complete(
      'sportystocks://auth/callback#access_token=a&refresh_token=b'
    )
  )
  assert.equal(sessionsSet, 0)
})
test('SDK errors never expose tokens or internal diagnostic text', async () => {
  const handler = exports.createAuthLinkCompleter({
    exchangeCodeForSession: async () => ({
      data: { session: null },
      error: { message: 'SECRET token' },
    }),
  })
  await assert.rejects(
    handler.complete('sportystocks://auth/callback?code=expired'),
    (error) =>
      !error.message.includes('SECRET') && /expired/.test(error.message)
  )
})

test('the completion hook runs once per link, however often it is delivered', async () => {
  const seen = []
  const handler = exports.createAuthLinkCompleter(
    {
      verifyOtp: async () => ({
        data: { session: { user: { id: 'player' } } },
        error: null,
      }),
    },
    (result) => seen.push(result.recovery)
  )
  const url = 'sportystocks://auth/callback?token_hash=hash&type=signup'
  await Promise.all([handler.complete(url), handler.complete(url)])
  assert.deepEqual(seen, [false])
})

test('a failed link never runs the completion hook', async () => {
  let calls = 0
  const handler = exports.createAuthLinkCompleter(
    {
      exchangeCodeForSession: async () => ({
        data: { session: null },
        error: { message: 'expired' },
      }),
    },
    () => calls++
  )
  await assert.rejects(handler.complete('sportystocks://auth/callback?code=x'))
  assert.equal(calls, 0)
})
