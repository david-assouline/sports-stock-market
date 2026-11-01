import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { test } from 'node:test'

const migrations = new URL('../supabase/migrations/', import.meta.url)
function migration(suffix: string) {
  const file = readdirSync(migrations).find((f) => f.endsWith(suffix))
  assert.ok(file, `missing migration *${suffix}`)
  return readFileSync(new URL(file, migrations), 'utf8')
}

test('a payout retry skips players an earlier attempt already settled', () => {
  const sql = migration('_update_settle_season_player_skip_settled.sql')
  const skip = sql.indexOf(
    'IF EXISTS(SELECT 1 FROM transactions WHERE season_payout_id=p_payout_id AND user_id=p_user_id) THEN'
  )
  assert.ok(skip > 0, 'whole-player skip is present')
  // Checked under the player lock, before any holding is read or retired.
  assert.ok(sql.indexOf('FOR UPDATE') < skip)
  assert.ok(skip < sql.indexOf('FOR h IN SELECT * FROM holdings'))
  assert.match(sql, /'already_settled',true/)
  // The per-team guard and the pending/cutoff checks stay.
  assert.match(sql, /AND team_id=h\.team_id\) THEN CONTINUE/)
  assert.match(sql, /season\.status<>'PENDING'/)
})

test('gift sends, invite holds and trade-ups record the basis that leaves, outside P&L', () => {
  const sql = migration('_add_transferred_cost_to_transactions.sql')
  for (const fn of ['send_gift_share', 'hold_invite_share', 'trade_up_gifts']) {
    const body = sql.slice(sql.indexOf(`FUNCTION public.${fn}`))
    assert.match(body, /cost_basis,realized_pnl,transferred_cost\)/, fn)
    // cost_basis and realized_pnl stay 0: the app's P&L views read them.
    assert.match(body, /'COMPLETED',0,0,basis\)/, fn)
  }
})
