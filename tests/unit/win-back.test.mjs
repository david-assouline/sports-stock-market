import assert from 'node:assert/strict'
import { test } from 'node:test'

const token = await import('../../src/lib/email/unsubscribe-token.ts')
const { renderWinBackEmail, APP_STORE_URL, PLAY_STORE_URL } =
  await import('../../src/lib/email/win-back.ts')

const SECRET = 'fixture-service-role-key'
const USER = '3f1c2a4e-5b6d-4e7f-8a9b-0c1d2e3f4a5b'
const OTHER = '9a8b7c6d-5e4f-4a3b-9c2d-1e0f9a8b7c6d'

test('unsubscribe links verify only for the player and secret they were signed with', () => {
  const t = token.signUnsubscribe(USER, SECRET)
  assert.equal(token.verifiedUnsubscribeUser({ u: USER, t }, SECRET), USER)
  assert.equal(token.verifiedUnsubscribeUser({ u: OTHER, t }, SECRET), null)
  assert.equal(token.verifiedUnsubscribeUser({ u: USER, t }, 'other'), null)
  assert.equal(token.verifiedUnsubscribeUser({ u: USER, t }, null), null)
  const tampered = (t[0] === 'A' ? 'B' : 'A') + t.slice(1)
  assert.equal(
    token.verifiedUnsubscribeUser({ u: USER, t: tampered }, SECRET),
    null
  )
  assert.equal(token.verifiedUnsubscribeUser({ u: 'x', t }, SECRET), null)
  assert.equal(token.verifiedUnsubscribeUser({}, SECRET), null)

  const url = new URL(
    token.unsubscribePageUrl('https://sportystocks.com', USER, SECRET)
  )
  assert.equal(url.pathname, '/unsubscribe')
  assert.equal(
    token.verifiedUnsubscribeUser(
      { u: url.searchParams.get('u'), t: url.searchParams.get('t') },
      SECRET
    ),
    USER
  )
})

test('the win-back email names teams and value in Sporty Coins and keeps to the brand rules', () => {
  const email = renderWinBackEmail({
    teamCount: 12,
    portfolioValue: 1035.555,
    unsubscribeUrl: 'https://sportystocks.com/unsubscribe?u=a&t=b',
    oneClickUnsubscribeUrl: 'https://sportystocks.com/api/unsubscribe?u=a&t=b',
    appUrl: 'https://sportystocks.com',
  })
  for (const body of [email.html, email.text]) {
    assert.match(body, /12 teams/)
    assert.match(body, /1,035\.5[56]/)
    assert.match(body, /Sporty Coins/)
    assert.match(body, /[Ff]ree shares are waiting/)
    assert.ok(body.includes(APP_STORE_URL))
    assert.ok(body.includes(PLAY_STORE_URL))
    assert.match(body, /Unsubscribe/)
    assert.doesNotMatch(body, /\$|USD|dollar|\bcash\b|real money|play money/i)
    assert.doesNotMatch(body, /\b(NFL|NBA|NHL|MLB)\b|title odds/)
  }
  assert.ok(email.html.includes('/unsubscribe?u=a&amp;t=b'))
  assert.equal(
    email.headers['List-Unsubscribe'],
    '<https://sportystocks.com/api/unsubscribe?u=a&t=b>'
  )
  assert.equal(
    email.headers['List-Unsubscribe-Post'],
    'List-Unsubscribe=One-Click'
  )
  const one = renderWinBackEmail({
    teamCount: 1,
    portfolioValue: 5,
    unsubscribeUrl: 'https://x.invalid/u',
    oneClickUnsubscribeUrl: 'https://x.invalid/o',
    appUrl: 'https://sportystocks.com',
  })
  assert.match(one.subject, /Your 1 team is waiting/)
})
