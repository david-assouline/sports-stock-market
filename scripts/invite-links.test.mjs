import assert from 'node:assert/strict'
import { test } from 'node:test'
import { parseInviteLink } from '../apps/mobile/src/lib/invite-links.ts'

test('invites survive web, custom scheme and Expo development routing', () => {
  for (const url of [
    'https://www.sportystocks.com/i/abc234',
    'https://sportystocks.com/i/ABC234/?source=share',
    'sportystocks://i/ABC234',
    'sportystocks:///i/ABC234',
    'exp://127.0.0.1:8081/--/i/ABC234',
  ])
    assert.equal(parseInviteLink(url), 'ABC234', url)
})

test('malformed or unrelated links never overwrite a pending invite', () => {
  for (const url of [
    'https://attacker.example/i/ABC234',
    'https://www.sportystocks.com/i/ABC234/extra',
    'https://www.sportystocks.com/i/ABC234XYZ',
    'sportystocks://i/ABC-234',
    'sportystocks://i/ABO234',
    'sportystocks://auth/callback?code=ABC234',
    'exp://127.0.0.1:8081/i/ABC234',
    'not a url',
  ])
    assert.equal(parseInviteLink(url), null, url)
})
