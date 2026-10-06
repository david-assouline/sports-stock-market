import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

const migration = readFileSync(
  new URL(
    '../supabase/migrations/20261006164335_update_trade_functions_first_trade_conversion.sql',
    import.meta.url
  ),
  'utf8'
)

const durableMigration = readFileSync(
  new URL(
    '../supabase/migrations/20261006164855_update_trade_functions_persistent_first_trade_marker.sql',
    import.meta.url
  ),
  'utf8'
)

test('durable activation backfill includes cleaned history and retained completed trades', () => {
  const backfill = durableMigration.slice(
    0,
    durableMigration.indexOf('CREATE OR REPLACE')
  )
  assert.match(backfill, /u\.last_trade_at IS NOT NULL OR EXISTS/)
  assert.match(
    backfill,
    /t\.type IN \('BUY', 'SELL'\) AND t\.status = 'COMPLETED'/
  )
  assert.match(backfill, /SET has_completed_first_trade = true/)
})

for (const side of ['buy', 'sell'] as const) {
  test(`${side}: first-trade detection stays inside the locked successful trade and preserves ledger logic`, () => {
    const file =
      side === 'buy'
        ? '20261004204229_update_execute_buy_messages_no_sc.sql'
        : '20261001155203_add_transaction_cost_basis_and_investing_reads.sql'
    const previous = readFileSync(
      new URL(`../supabase/migrations/${file}`, import.meta.url),
      'utf8'
    )
    const extract = (sql: string) => {
      const start = sql.indexOf(
        `CREATE OR REPLACE FUNCTION public.execute_${side}`
      )
      assert.ok(start >= 0)
      return sql.slice(start, sql.indexOf('$$;', start) + 3)
    }
    const body = extract(migration)
    const lock = body.indexOf('FOR UPDATE;')
    const detection = body.indexOf('SELECT NOT EXISTS (')
    const insert = body.indexOf('INSERT INTO transactions')
    const returned = body.indexOf("'is_first_trade', v_is_first_trade")
    assert.ok(
      lock >= 0 && lock < detection && detection < insert && insert < returned
    )
    assert.match(
      body,
      /WHERE user_id = v_user_id AND type IN \('BUY', 'SELL'\) AND status = 'COMPLETED'/
    )

    // Removing the additive conversion metadata must recover the prior function
    // exactly: no balance, holding, validation, or ledger change is permitted.
    const stripped = body
      .replace('  v_is_first_trade BOOLEAN;\n', '')
      .replace(
        /  -- Both trade functions hold[\s\S]*?\) INTO v_is_first_trade;\n\n/,
        ''
      )
      .replace("    'is_first_trade', v_is_first_trade,\n", '')
    assert.equal(stripped, extract(previous))

    const durableBody = extract(durableMigration)
    const readFlag = durableBody.indexOf(
      'SELECT balance, NOT has_completed_first_trade'
    )
    const durableLock = durableBody.indexOf('FOR UPDATE;')
    const writeFlag = durableBody.indexOf('has_completed_first_trade = true')
    const durableInsert = durableBody.indexOf('INSERT INTO transactions')
    assert.ok(
      readFlag >= 0 &&
        readFlag < durableLock &&
        durableLock < writeFlag &&
        writeFlag < durableInsert
    )
    assert.ok(!durableBody.includes('SELECT NOT EXISTS'))
    // Eligibility survives ledger cleanup because the successful trade writes
    // the server-owned flag in the same transaction as its financial effects.
    const durableStripped = durableBody
      .replace('  v_is_first_trade BOOLEAN;\n', '')
      .replace(
        'SELECT balance, NOT has_completed_first_trade INTO v_balance, v_is_first_trade\n  FROM users WHERE id = v_user_id FOR UPDATE;',
        'SELECT balance INTO v_balance FROM users WHERE id = v_user_id FOR UPDATE;'
      )
      .replace(
        'UPDATE users SET balance = v_new_balance, last_trade_at = NOW(),\n    has_completed_first_trade = true WHERE id = v_user_id;',
        'UPDATE users SET balance = v_new_balance, last_trade_at = NOW() WHERE id = v_user_id;'
      )
      .replace("    'is_first_trade', v_is_first_trade,\n", '')
    assert.equal(durableStripped, extract(previous))
  })
}
