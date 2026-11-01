import assert from 'node:assert/strict'
import test from 'node:test'
import {
  rankMembers,
  type GroupMember,
} from '../apps/mobile/src/lib/group-rank'
import {
  parseGroupLink,
  parseInviteLink,
} from '../apps/mobile/src/lib/invite-links'

test('8-character codes are groups, 6-character codes are friend invites', () => {
  for (const url of [
    'https://www.sportystocks.com/i/abcd2345',
    'https://sportystocks.com/i/ABCD2345/?source=share',
    'sportystocks://i/ABCD2345',
    'exp://127.0.0.1:8081/--/i/ABCD2345',
  ]) {
    assert.equal(parseGroupLink(url), 'ABCD2345', url)
    assert.equal(parseInviteLink(url), null, url)
  }
  assert.equal(parseGroupLink('sportystocks://i/ABC234'), null)
  assert.equal(parseInviteLink('sportystocks://i/ABC234'), 'ABC234')
  // I, L, O, 0 and 1 are never in a code.
  assert.equal(parseGroupLink('sportystocks://i/ABCD2O45'), null)
  assert.equal(parseGroupLink('https://evil.example/i/ABCD2345'), null)
})

const member = (
  username: string,
  since: number,
  week: number
): GroupMember => ({
  userId: username,
  username,
  totalValue: 1000,
  gainSinceJoin: since,
  gainWeek: week,
  isMe: false,
  isOwner: false,
})

test('standings rank by the chosen gain, and ties share a rank', () => {
  const members = [
    member('ava', 4, -1),
    member('ben', 10, 2),
    member('cy', 4, 5),
    member('dee', -3, 0),
  ]
  assert.deepEqual(
    rankMembers(members, 'since').map((r) => `${r.rank} ${r.member.username}`),
    ['1 ben', '2 ava', '2 cy', '4 dee']
  )
  assert.deepEqual(
    rankMembers(members, 'week').map((r) => r.member.username),
    ['cy', 'ben', 'dee', 'ava']
  )
})
