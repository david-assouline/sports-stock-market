import assert from 'node:assert/strict'
import { test } from 'node:test'
import { loadService } from './helpers/module.mjs'

const apiGame = (over = {}) => ({
  id: 'g1',
  sport_key: 'icehockey_nhl',
  sport_title: 'NHL',
  commence_time: '2026-10-31T23:00:00Z',
  completed: false,
  home_team: 'Toronto Maple Leafs',
  away_team: 'Boston Bruins',
  scores: null,
  last_update: null,
  ...over,
})

function harness(existing, games) {
  const writes = []
  const client = {
    from() {
      return {
        select() {
          return this
        },
        eq() {
          return this
        },
        async single() {
          return { data: existing, error: null }
        },
        update(record) {
          writes.push({ action: 'update', record })
          return { eq: async () => ({ error: null }) }
        },
        async insert(record) {
          writes.push({ action: 'insert', record })
          return { error: null }
        },
      }
    },
  }
  const service = loadService(
    'src/lib/services/odds-api-sync.ts',
    {
      '@supabase/supabase-js': { createClient: () => client },
      '@/lib/config/sports': {
        getOddsApiKeys: () => ['k1'],
        ODDS_API_KEY_RETRY_STATUSES: new Set([401, 429]),
      },
    },
    {
      process: {
        env: {
          NEXT_PUBLIC_SUPABASE_URL: 'https://fixture.invalid',
          SUPABASE_SERVICE_ROLE_KEY: 'fixture',
        },
      },
      fetch: async () => ({ ok: true, json: async () => games }),
    }
  )
  return { ...service, writes }
}

test('a rescheduled game moves its start time, which team locks follow', async () => {
  const h = harness(
    {
      id: 'g1',
      commence_time: '2026-10-30T23:00:00+00:00',
      completed: false,
      scores: null,
      last_update: null,
    },
    [apiGame()]
  )
  const result = await h.syncGamesFromOddsApi('icehockey_nhl')
  assert.equal(result.updated, 1)
  assert.equal(h.writes[0].record.commence_time, '2026-10-31T23:00:00Z')
})

test('the same instant in another format is not a change', async () => {
  const h = harness(
    {
      id: 'g1',
      commence_time: '2026-10-31T23:00:00+00:00',
      completed: false,
      scores: null,
      last_update: null,
    },
    [apiGame()]
  )
  const result = await h.syncGamesFromOddsApi('icehockey_nhl')
  assert.equal(result.unchanged, 1)
  assert.equal(h.writes.length, 0)
})
