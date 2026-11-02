import assert from 'node:assert/strict'
import test from 'node:test'
import {
  effectConfetti,
  flairBadge,
  frameColor,
} from '../apps/mobile/src/lib/cosmetic-look'

test('frames draw a ring; the team frame wears the team color', () => {
  assert.equal(frameColor(null, '#123456'), null)
  assert.equal(frameColor('frame-team', '#123456'), '#123456')
  assert.equal(frameColor('frame-team', null), null)
  assert.equal(frameColor('frame-gold', null), '#FFD23F')
  assert.equal(frameColor('retired-frame', null), null)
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
