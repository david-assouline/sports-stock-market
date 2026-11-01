import assert from 'node:assert/strict'
import { test } from 'node:test'
import { loadService } from './helpers/module.mjs'

const id = (prefix, n) => `${prefix}-${String(n).padStart(5, '0')}`

// A PostgREST stand-in that honours order(id), gt(id), limit and range, and runs a
// hook between pages so a test can change the table mid-read.
function harness({ users, holdings, betweenPages = () => {} }) {
  const tables = { users, holdings, team_prices: [], teams: [] }
  const inserted = []
  const reads = { users: 0, holdings: 0 }
  const client = {
    from(table) {
      const state = { after: null, limit: Infinity, offset: 0 }
      const query = {
        select: () => query,
        order: () => query,
        limit(n) {
          state.limit = n
          return query
        },
        range(from, to) {
          state.offset = from
          state.limit = to - from + 1
          return query
        },
        gt(_col, value) {
          state.after = value
          return query
        },
        // One row per user per day: the job must upsert on that key.
        upsert: async (rows, options) => {
          assert.equal(options?.onConflict, 'user_id,snapshot_day')
          inserted.push(...rows)
          return { error: null }
        },
        then(resolve) {
          if (table in reads) {
            if (reads[table]++ > 0) betweenPages(tables, table)
          }
          const rows = [...tables[table]]
            .sort((a, b) => (a.id < b.id ? -1 : 1))
            .filter((r) => state.after === null || r.id > state.after)
            .slice(state.offset, state.offset + state.limit)
          return resolve({ data: rows, error: null })
        },
      }
      return query
    },
  }
  const service = loadService(
    'src/lib/services/portfolio-snapshot.ts',
    { '@supabase/supabase-js': { createClient: () => client } },
    {
      Map,
      process: {
        env: {
          NEXT_PUBLIC_SUPABASE_URL: 'https://fixture.invalid',
          SUPABASE_SERVICE_ROLE_KEY: 'fixture',
        },
      },
    }
  )
  return { ...service, inserted }
}

const user = (n) => ({ id: id('u', n), balance: 100, deposits: 100 })
const holding = (n, userN) => ({
  id: id('h', n),
  user_id: id('u', userN),
  team_id: 't1',
  quantity: 1,
  total_cost: 1,
})

test('every user past the 1000-row window gets a snapshot', async () => {
  const h = harness({
    users: Array.from({ length: 2500 }, (_, i) => user(i)),
    holdings: [],
  })
  const result = await h.createPortfolioSnapshots()
  assert.equal(result.totalUsers, 2500)
  assert.equal(result.snapshotted, 2500)
  assert.equal(new Set(h.inserted.map((s) => s.user_id)).size, 2500)
})

test('a holding deleted during the read does not make the next page skip one', async () => {
  const holdings = Array.from({ length: 1500 }, (_, i) => holding(i, 0))
  const h = harness({
    users: [user(0)],
    holdings,
    // A sale removes an early holding between page 1 and page 2. With offset
    // paging, row 1000 would slide into page 1's window and be missed.
    betweenPages: (tables, table) => {
      if (table === 'holdings')
        tables.holdings = tables.holdings.filter((r) => r.id !== id('h', 5))
    },
  })
  await h.createPortfolioSnapshots()
  const breakdown = h.inserted[0].breakdown
  assert.equal(breakdown.length, 1500)
})
