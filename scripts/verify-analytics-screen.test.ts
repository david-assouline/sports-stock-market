import assert from 'node:assert/strict'
import { test } from 'node:test'
import { analyticsScreen } from '../apps/mobile/src/lib/analytics-screen.ts'

test('analytics replaces player, team and invite identifiers with fixed labels', () => {
  assert.equal(analyticsScreen('/players/private-player-id'), 'player_profile')
  assert.equal(analyticsScreen('/team/team-id'), 'team')
  assert.equal(analyticsScreen('/i/SECRET'), 'invite_link')
  assert.equal(analyticsScreen('/players/search'), 'player_search')
  assert.equal(analyticsScreen('/players/invite'), 'invite_friends')
  assert.equal(analyticsScreen('/players/report'), 'report_player')
})
test('unknown paths and inherited object keys never become screen names', () => {
  assert.equal(analyticsScreen('constructor'), null)
  assert.equal(analyticsScreen('/unexpected/private-value'), null)
  assert.equal(analyticsScreen('/auth/callback?code=SECRET'), null)
  assert.equal(analyticsScreen('/team/id/extra'), null)
  assert.equal(analyticsScreen('/'), 'home')
})
