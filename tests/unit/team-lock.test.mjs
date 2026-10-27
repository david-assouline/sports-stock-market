import assert from 'node:assert/strict'
import { test } from 'node:test'
import { loadService } from './helpers/module.mjs'

const lockReasons = loadService('src/lib/services/lock-reasons.ts')
const OUT = lockReasons.ELIMINATED_LOCK_REASON
const past = '2026-10-01T00:00:00Z'

function harness({ teams, games, expired }) {
  const writes = []
  const client = {
    from(table) {
      const filters = {}
      let record = null
      return {
        select() {
          return this
        },
        eq(key, value) {
          filters[key] = value
          return this
        },
        lte() {
          return this
        },
        lt() {
          return this
        },
        update(next) {
          record = next
          return this
        },
        async single() {
          return { data: teams.find((t) => t.id === filters.id) ?? null }
        },
        then(resolve, reject) {
          if (record) writes.push({ table, record, id: filters.id })
          const data = record
            ? null
            : table === 'games'
              ? games
              : filters.is_locked
                ? expired
                : teams
          return Promise.resolve({ data, error: null }).then(resolve, reject)
        },
      }
    },
  }
  const service = loadService(
    'src/lib/services/team-lock.ts',
    {
      '@supabase/supabase-js': { createClient: () => client },
      '@/lib/config/team-name-mapping': { normalizeTeamName: (name) => name },
      '@/lib/services/lock-reasons': lockReasons,
    },
    {
      process: {
        env: {
          NEXT_PUBLIC_SUPABASE_URL: 'https://fixture.invalid',
          NEXT_PUBLIC_SUPABASE_ANON_KEY: 'fixture',
        },
      },
    }
  )
  return { ...service, writes }
}

const team = (id, lock = {}) => ({
  id,
  full_name: id,
  sport: 'MLB',
  is_locked: false,
  lock_reason: null,
  locked_until: null,
  ...lock,
})

test('a game lock never overwrites an elimination lock', async () => {
  const h = harness({
    teams: [
      team('Eliminated', { is_locked: true, lock_reason: OUT }),
      team('Playing'),
    ],
    games: [
      {
        home_team: 'Eliminated',
        away_team: 'Playing',
        sport_title: 'MLB',
        completed: false,
        scores: [{ name: 'Playing', score: '1' }],
        commence_time: past,
      },
    ],
    expired: [],
  })
  const result = await h.lockUpcomingTeams()
  assert.equal(result.errors.length, 0)
  assert.equal(result.teamsLocked, 1)
  assert.equal(h.writes.length, 1)
  assert.equal(h.writes[0].id, 'Playing')
  assert.equal(h.writes[0].record.lock_reason, 'Game in progress')
})

test('the expiry sweep never unlocks an eliminated team, even with a past expiry', async () => {
  const h = harness({
    teams: [
      team('Eliminated', { is_locked: true, lock_reason: OUT }),
      team('Finished', { is_locked: true, lock_reason: 'Game in progress' }),
    ],
    games: [],
    expired: [
      { id: 'Eliminated', locked_until: past, lock_reason: OUT },
      { id: 'Finished', locked_until: past, lock_reason: 'Game in progress' },
    ],
  })
  const result = await h.lockUpcomingTeams()
  assert.equal(result.teamsUnlocked, 1)
  assert.equal(h.writes.length, 1)
  assert.equal(h.writes[0].id, 'Finished')
  assert.equal(h.writes[0].record.is_locked, false)
})

test('isTeamLocked keeps an elimination lock regardless of locked_until', async () => {
  const h = harness({
    teams: [
      team('Eliminated', {
        is_locked: true,
        lock_reason: OUT,
        locked_until: past,
      }),
      team('Finished', {
        is_locked: true,
        lock_reason: 'Game in progress',
        locked_until: past,
      }),
    ],
    games: [],
    expired: [],
  })
  const out = await h.isTeamLocked('Eliminated')
  assert.equal(out.locked, true)
  assert.equal(out.reason, OUT)
  assert.equal((await h.isTeamLocked('Finished')).locked, false)
})
