import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import test from 'node:test'
import {
  INVITE_SHARE_DAYS,
  addInviteShareLabel,
  inviteShareDaysLeft,
  inviteShareLine,
  inviteShareReturnLine,
  inviteText,
  redeemNotice,
} from '../apps/mobile/src/lib/invite-share'

const migrations = new URL('../supabase/migrations/', import.meta.url)
function migration(suffix: string) {
  const file = readdirSync(migrations).find((f) => f.endsWith(suffix))
  assert.ok(file, `missing migration *${suffix}`)
  return readFileSync(new URL(file, migrations), 'utf8')
}

const DAY = 24 * 60 * 60 * 1000
const now = Date.parse('2026-10-27T12:00:00Z')
const URL_ = 'https://www.sportystocks.com/i/ABC234'

test('invite share copy is one short line per element', () => {
  assert.equal(
    addInviteShareLabel('Dodgers'),
    'Add a Dodgers share to your invite'
  )
  assert.equal(
    addInviteShareLabel('Oilers'),
    'Add an Oilers share to your invite'
  )
  assert.equal(
    inviteShareLine('Dodgers'),
    'Your invite includes 1 Dodgers share'
  )
})

test('the return line counts whole days and never goes negative', () => {
  const in9 = new Date(now + 9 * DAY).toISOString()
  assert.equal(inviteShareDaysLeft(in9, now), 9)
  assert.equal(
    inviteShareReturnLine(in9, now),
    'Back to you in 9 days if no one joins'
  )
  const soon = new Date(now + 2 * 60 * 60 * 1000).toISOString()
  assert.equal(
    inviteShareReturnLine(soon, now),
    'Back to you within a day if no one joins'
  )
  const past = new Date(now - DAY).toISOString()
  assert.equal(inviteShareDaysLeft(past, now), 0)
  assert.equal(inviteShareDaysLeft('not a date', now), 0)
  const full = new Date(now + INVITE_SHARE_DAYS * DAY).toISOString()
  assert.equal(inviteShareDaysLeft(full, now), 14)
})

test('the share message adds the held share only when there is one', () => {
  assert.equal(
    inviteText(URL_, 25, null),
    `Trade your favorite teams with me on Sporty Stocks. You get 25 free shares of a random team when you join: ${URL_}`
  )
  const withShare = inviteText(URL_, 25, 'Dodgers')
  assert.ok(withShare.includes('Your invite includes 1 Dodgers share'))
  assert.ok(withShare.endsWith(URL_))
})

test('the redeem notice names the extra share', () => {
  assert.equal(
    redeemNotice('sam', 25, null),
    'You joined sam’s invite. Your 25-share gift is in your gift box on Home.'
  )
  assert.ok(
    redeemNotice('sam', 25, 'Los Angeles Dodgers').includes(
      '25-share gift and 1 Los Angeles Dodgers share'
    )
  )
})

test('copy follows the brand rules', () => {
  const lines = [
    addInviteShareLabel('Dodgers'),
    inviteShareLine('Dodgers'),
    inviteShareReturnLine(new Date(now + 3 * DAY).toISOString(), now),
    inviteText(URL_, 25, 'Dodgers'),
    redeemNotice('sam', 25, 'Los Angeles Dodgers'),
  ]
  for (const line of lines) {
    assert.doesNotMatch(line, /\$|USD|dollar|cash|real money|play money|—/i)
    assert.doesNotMatch(line, /\b(NHL|NBA|NFL|MLB)\b/)
  }
})

test('the migration holds one share per player, 14 days, for newer accounts', () => {
  const sql = migration('_create_invite_gift_shares.sql')
  assert.match(
    sql,
    /UNIQUE INDEX invite_gift_shares_one_pending[^;]*WHERE status='pending'/
  )
  assert.match(sql, /UNIQUE INDEX invite_gift_shares_recipient/)
  assert.match(sql, /INTERVAL '14 days'/)
  assert.match(sql, /ENABLE ROW LEVEL SECURITY/)
  // Only sendable gifted shares, and only for accounts created after the hold.
  assert.match(sql, /FROM gift_sendable_shares\(uid\) WHERE team_id=p_team/)
  assert.match(sql, /p_joined<=g\.created_at THEN RETURN NULL/)
  // Held or given-away shares stop counting as sendable or tradeable.
  assert.equal(sql.match(/status<>'returned'/g)?.length, 2)
  // Expiry is lazy: the sync and the reads settle what's due.
  assert.match(
    sql,
    /PERFORM offer_friend_pick\(uid\);\n[^\n]*\n  PERFORM invite_share_expire\(uid\);/
  )
  assert.match(
    sql,
    /v_share := invite_share_claim\(v_me, v_referrer, v_joined\)/
  )
  // Internal helpers are never callable by clients.
  for (const fn of [
    'invite_share_settle(UUID,TEXT)',
    'invite_share_expire(UUID)',
    'invite_share_state(UUID)',
    'invite_share_claim(UUID,UUID,TIMESTAMPTZ)',
  ])
    assert.ok(
      sql.includes(
        `REVOKE ALL ON FUNCTION public.${fn} FROM PUBLIC,anon,authenticated`
      ),
      fn
    )
})
