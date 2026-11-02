import assert from 'node:assert/strict'
import test from 'node:test'
import {
  effectConfetti,
  flairBadge,
  frameColor,
} from '../apps/mobile/src/lib/cosmetic-look'

test('frames draw a ring; the team frame wears a team color that shows', () => {
  const dark = '#0C0E14'
  const light = '#FFFFFF'
  const steelers = { color: '#000000', secondary: '#FCB514' }
  const oilers = { color: '#FF4C00', secondary: '#041E42' }
  assert.equal(frameColor(null, oilers, dark, 'gray'), null)
  assert.equal(frameColor('frame-team', oilers, dark, 'gray'), '#FF4C00')
  // Black vanishes on dark mode, so the second color takes over.
  assert.equal(frameColor('frame-team', steelers, dark, 'gray'), '#FCB514')
  assert.equal(frameColor('frame-team', steelers, light, 'gray'), '#000000')
  // Neither color shows: the neutral fallback.
  assert.equal(
    frameColor(
      'frame-team',
      { color: '#000000', secondary: '#111111' },
      dark,
      'gray'
    ),
    'gray'
  )
  assert.equal(frameColor('frame-team', null, dark, 'gray'), 'gray')
  assert.equal(frameColor('frame-gold', null, dark, 'gray'), '#FFD23F')
  assert.equal(frameColor('retired-frame', null, dark, 'gray'), null)
})

test('flair is an emoji badge or the team ticker', () => {
  assert.deepEqual(flairBadge('flair-crown', null), { emoji: '👑' })
  assert.deepEqual(flairBadge('flair-ticker', 'EDM'), { ticker: 'EDM' })
  assert.equal(flairBadge('flair-ticker', null), null)
  assert.equal(flairBadge(null, 'EDM'), null)
})

test('sale effects change the confetti, team colors by default', () => {
  const team = ['#041E42', '#FF4C00']
  assert.deepEqual(effectConfetti(null, team), { colors: team, double: false })
  assert.deepEqual(effectConfetti('effect-burst', team), {
    colors: team,
    double: true,
  })
  assert.equal(effectConfetti('effect-gold', team).colors[0], '#FFD23F')
})
