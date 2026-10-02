import assert from 'node:assert/strict'
import { test } from 'node:test'
import { renderDiagnostic } from '../apps/mobile/src/lib/crash-diagnostic'
import { analyticsScreen } from '../apps/mobile/src/lib/analytics-screen'

test('handled diagnostics exclude messages, multiline data and URL tokens', () => {
  const error = new Error('private@example.com')
  error.stack =
    'Error: private@example.com\nsecret message continuation\n    at Screen (http://localhost/index.bundle?token=private:12:3)'
  const report = renderDiagnostic(error)
  assert.equal(report.name, 'RenderError')
  assert.equal(report.message, 'Screen rendering failed')
  assert.ok(report.stack?.includes('at Screen'))
  assert.ok(!report.stack?.includes('private'))
  assert.ok(!report.stack?.includes('secret'))
  assert.ok(!report.stack?.includes('token'))
  error.stack =
    'Error: private\n    at Screen (index.bundle&token=private:12:3)'
  assert.ok(!renderDiagnostic(error).stack?.includes('private'))
})

test('crash screen context drops dynamic identifiers and unknown links', () => {
  assert.equal(analyticsScreen('/players/private-id'), 'player_profile')
  assert.equal(analyticsScreen('/i/PRIVATE'), 'invite_link')
  assert.equal(analyticsScreen('/auth/callback?token=PRIVATE'), null)
})
