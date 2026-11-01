import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  inviteOptOutUrls,
  signUnsubscribe,
  verifiedInviteOptOut,
  verifiedUnsubscribeUser,
} from '../src/lib/email/unsubscribe-token'

const secret = 'fixture-secret'
const invite = '0b6a7c1e-2f43-4c3b-9a65-7d1d2b3c4e5f'

test('invite opt-out links verify, carry no address, and resist tampering', () => {
  const { page, oneClick } = inviteOptOutUrls(
    'https://sportystocks.com',
    invite,
    secret
  )
  for (const link of [page, oneClick]) {
    const url = new URL(link)
    assert.ok(!link.includes('@'))
    assert.equal(
      verifiedInviteOptOut(
        { i: url.searchParams.get('i'), t: url.searchParams.get('t') },
        secret
      ),
      invite
    )
  }
  assert.equal(new URL(page).pathname, '/unsubscribe')
  assert.equal(new URL(oneClick).pathname, '/api/unsubscribe')
  const t = new URL(page).searchParams.get('t')
  assert.equal(
    verifiedInviteOptOut(
      { i: '0b6a7c1e-2f43-4c3b-9a65-7d1d2b3c4e60', t },
      secret
    ),
    null
  )
  assert.equal(verifiedInviteOptOut({ i: invite, t }, 'other-secret'), null)
  assert.equal(verifiedInviteOptOut({ i: invite, t }, null), null)
})

test('player and invite links are signed apart, so neither replays as the other', () => {
  const playerToken = signUnsubscribe(invite, secret)
  assert.equal(
    verifiedInviteOptOut({ i: invite, t: playerToken }, secret),
    null
  )
  const inviteToken = new URL(
    inviteOptOutUrls('https://sportystocks.com', invite, secret).page
  ).searchParams.get('t')
  assert.equal(
    verifiedUnsubscribeUser({ u: invite, t: inviteToken }, secret),
    null
  )
})
