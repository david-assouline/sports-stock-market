import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import test from 'node:test'
import { RARITIES } from '../packages/brand/src/rarity'
import {
  luckLabel,
  openAllSummary,
  revealOrder,
  tierOdds,
  tradeUpOdds,
} from '../apps/mobile/src/lib/gift-odds'

const migrations = new URL('../supabase/migrations/', import.meta.url)
function migration(suffix: string) {
  const file = readdirSync(migrations).find((f) => f.endsWith(suffix))
  assert.ok(file, `missing migration *${suffix}`)
  return readFileSync(new URL(file, migrations), 'utf8')
}

test('SQL gift tiers use the same floors as the brand rarity scale', () => {
  const sql = migration('_update_grant_share_opening_tier_counts.sql')
  const body = sql.slice(sql.indexOf('FUNCTION public.gift_tier'))
  const floors = [
    ...body.matchAll(/p_price>=(\d+(?:\.\d+)?) THEN '(\w+)'/g),
  ].map((m) => [m[2], Number(m[1])])
  assert.deepEqual(
    floors,
    RARITIES.filter((r) => r.min > 0).map((r) => [r.key, r.min])
  )
  assert.match(body, /ELSE 'common' END/)
})

test('tier odds are each tier’s share of the pool, highest first, zero tiers left out', () => {
  const odds = tierOdds(
    { legendary: 1, elite: 4, epic: 18, rare: 24, common: 27 },
    74
  )
  assert.deepEqual(
    odds.map((o) => [o.rarity.key, o.percent]),
    [
      ['legendary', '1'],
      ['elite', '5'],
      ['epic', '24'],
      ['rare', '32'],
      ['common', '36'],
    ]
  )
  // A guaranteed Epic+ draw only lists the tiers in it.
  assert.deepEqual(
    tierOdds({ legendary: 1, elite: 4, epic: 18, rare: 0, common: 0 }, 23).map(
      (o) => o.rarity.key
    ),
    ['legendary', 'elite', 'epic']
  )
  assert.equal(tierOdds({ legendary: 1, common: 299 }, 300)[0]?.percent, '<1')
  assert.deepEqual(tierOdds(undefined, 10), [])
  assert.deepEqual(tierOdds({ rare: 0 }, 0), [])
  // Without a pool size the counts are the denominator.
  assert.equal(tierOdds({ rare: 1, common: 3 })[0]?.percent, '25')
})

test('luck meter reads as one short line', () => {
  assert.equal(luckLabel(1), 'Epic+ guaranteed')
  assert.equal(luckLabel(2), 'Epic+ in 2')
  assert.equal(luckLabel(5), 'Epic+ in 5')
  assert.equal(luckLabel(null), null)
  assert.equal(luckLabel(undefined), null)
  assert.equal(luckLabel(0), null)
})

const gift = (id: string, price: number, quantity = 1) => ({
  id,
  share: { price, value: price * quantity, quantity },
})

test('open all reveals the rarest gift last and keeps ties in order', () => {
  const gifts = [gift('a', 25), gift('b', 1), gift('c', 6), gift('d', 1)]
  assert.deepEqual(
    revealOrder(gifts).map((g) => g.id),
    ['b', 'd', 'c', 'a']
  )
  assert.deepEqual(
    gifts.map((g) => g.id),
    ['a', 'b', 'c', 'd']
  )
  // Older gifts without a price use value per share.
  assert.deepEqual(
    revealOrder([
      { id: 'x', share: { value: 40, quantity: 2 } },
      { id: 'y', share: { value: 3, quantity: 1 } },
    ]).map((g) => g.id),
    ['y', 'x']
  )
})

test('open all sums shares and names the best tier pulled', () => {
  assert.equal(
    openAllSummary([gift('a', 25), gift('b', 1, 2), gift('c', 6, 4)]),
    '+7 shares, 1 Legendary'
  )
  assert.equal(
    openAllSummary([gift('a', 6), gift('b', 7), gift('c', 1)]),
    '+3 shares, 2 Epic'
  )
  assert.equal(openAllSummary([gift('a', 1), gift('b', 1.5)]), '+2 shares')
  assert.equal(openAllSummary([gift('a', 1)]), '+1 share')
})

test('trade-up odds are exact: one team in the next tier, uniform', () => {
  assert.equal(tradeUpOdds(25), '1 of 25 teams, 4% each')
  assert.equal(tradeUpOdds(1), '1 team, 100%')
  assert.equal(tradeUpOdds(150), '1 of 150 teams, <1% each')
  assert.equal(tradeUpOdds(0), 'No team in the draw right now')
})

test('invite: the friend is paid when the code is applied, the inviter on the first trade', () => {
  const sql = migration('_update_complete_referral_pay_friend_on_signup.sql')
  const redeem = sql.slice(sql.indexOf('FUNCTION public.redeem_referral_code'))
  const complete = sql.slice(
    sql.indexOf('FUNCTION public.complete_referral'),
    sql.indexOf('FUNCTION public.redeem_referral_code')
  )
  assert.match(
    redeem,
    /v_gift := grant_referral_friend_gift\(v_me, v_referrer\)/
  )
  // The inviter's half stays behind the friend's first buy.
  assert.doesNotMatch(redeem, /grant_share_opening\(v_referrer/)
  assert.match(complete, /WHERE referred_id = p_user_id AND status = 'PENDING'/)
  assert.match(
    complete,
    /grant_share_opening\(r\.referrer_id, 'referral:' \|\| r\.referred_id/
  )
  // Coins fall back only when no gift row exists, so nothing pays twice.
  assert.match(
    complete,
    /ELSIF NOT EXISTS \(SELECT 1 FROM game_rewards WHERE user_id = r\.referrer_id/
  )
  const friend = sql.slice(
    sql.indexOf('FUNCTION public.grant_referral_friend_gift'),
    sql.indexOf('FUNCTION public.complete_referral')
  )
  assert.match(friend, /FOR UPDATE/)
  assert.match(
    friend,
    /IF EXISTS \(SELECT 1 FROM game_rewards WHERE user_id = p_referred AND key = v_key\)/
  )
})

test('trade-ups only take gifted shares, under the player lock, and roll back without a team to draw', () => {
  const sql = migration('_create_gift_trade_ups.sql')
  const shares = sql.slice(sql.indexOf('FUNCTION public.gift_trade_up_shares'))
  assert.match(shares, /share IS NOT NULL AND seen_at IS NOT NULL/)
  assert.match(
    shares,
    /LEAST\(h\.quantity,COALESCE\(g\.q,0\)-COALESCE\(c\.q,0\)\)/
  )
  const trade = sql.slice(sql.indexOf('FUNCTION public.trade_up_gifts'))
  assert.ok(
    trade.indexOf('FOR UPDATE') < trade.indexOf('gift_trade_up_shares(uid)'),
    'lock before reading holdings'
  )
  assert.match(trade, /RAISE EXCEPTION 'No % team is in the draw/)
  // Out of investing P&L: zero coins, zero basis, zero realized P&L.
  assert.match(trade, /'EXPIRY',r\.team_id,take,r\.price,0,balance_now,0,/)
  assert.match(trade, /'COMPLETED',0,0\)/)
  assert.match(sql, /ENABLE ROW LEVEL SECURITY/)
})

test('trade-ups count only gifts still held: sells and past seasons reduce them', () => {
  const sql = migration('_update_gift_trade_up_shares_held_only.sql')
  // Everything counts from the sport's last completed payout.
  assert.match(sql, /sp\.status='COMPLETED'/)
  assert.match(sql, /r\.created_at>since\.at/)
  assert.match(sql, /used\.created_at>since\.at/)
  // Shares sold since the first gift come off what can be traded up.
  assert.match(sql, /tx\.type='SELL' AND tx\.status='COMPLETED'/)
  assert.match(sql, /tx\.created_at>=g\.first_at/)
  assert.match(sql, /g\.q-COALESCE\(u\.q,0\)-COALESCE\(sold\.q,0\)/)
  // Still capped by what the player holds, and still private.
  assert.match(sql, /LEAST\(h\.quantity,r\.q\)/)
  assert.match(sql, /FROM PUBLIC,anon,authenticated/)
})
