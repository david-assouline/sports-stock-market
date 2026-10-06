import assert from 'node:assert/strict'
import { test } from 'node:test'
import { inviteCodeSchema, publicUsername } from '../../src/lib/referrals.ts'
import { parseAuthLink } from '../../apps/mobile/src/lib/auth-links.ts'
import {
  generateAllPairs,
  normalizeMatchupSlug,
  parseMatchupSlug,
} from '../../src/lib/utils/comparison.ts'

test('typed referral codes normalize whitespace/case but reject ambiguous or malformed codes', () => {
  assert.equal(inviteCodeSchema.parse('  abc234  '), 'ABC234')
  for (const code of [
    'ABO234',
    'ABI234',
    'ABL234',
    'ABC230',
    'ABC231',
    'ABCDE',
    'ABCDEFG',
    'ABC-23',
    '',
    null,
    123456,
  ])
    assert.equal(inviteCodeSchema.safeParse(code).success, false, String(code))
})

test('public usernames remove legacy email domains while preserving chosen display names', () => {
  assert.equal(publicUsername('fan@example.com'), 'fan')
  assert.equal(publicUsername('sports-fan'), 'sports-fan')
  assert.equal(publicUsername('Fan_Name'), 'Fan_Name')
})

test('auth callback error beats credential payload and never echoes server diagnostics', () => {
  assert.throws(
    () => parseAuthLink('sportystocks://auth/callback?code=valid&error=SECRET'),
    (error) =>
      /declined/.test(error.message) && !error.message.includes('SECRET')
  )
  assert.throws(
    () =>
      parseAuthLink('sportystocks://auth/callback?token_hash=h&type=magiclink'),
    /incomplete/
  )
  assert.deepEqual(
    parseAuthLink('sportystocks://auth/callback?token_hash=h&type=recovery'),
    {
      kind: 'otp',
      tokenHash: 'h',
      type: 'recovery',
    }
  )
})

test('comparison pair generation is canonical, complete and leaves caller order untouched', () => {
  const abbreviations = ['TOR', 'bos', 'LAL', 'NYK']
  const pairs = generateAllPairs(abbreviations)
  assert.equal(pairs.length, 6)
  assert.equal(new Set(pairs.map((p) => p.slug)).size, 6)
  assert.deepEqual(abbreviations, ['TOR', 'bos', 'LAL', 'NYK'])
  assert.equal(
    normalizeMatchupSlug('TOR', 'BOS'),
    normalizeMatchupSlug('BOS', 'TOR')
  )
  assert.deepEqual(parseMatchupSlug('bos-vs-tor'), {
    team1: 'BOS',
    team2: 'TOR',
  })
  for (const slug of [
    'BOS-vs-TOR',
    'bos-vs-tor/extra',
    'a-vs-tor',
    'boston-vs-tor',
    'bos-tor',
  ])
    assert.equal(parseMatchupSlug(slug), null)
  assert.deepEqual(generateAllPairs([]), [])
  assert.deepEqual(generateAllPairs(['TOR']), [])
})
