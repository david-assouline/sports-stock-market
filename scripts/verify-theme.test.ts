import assert from 'node:assert/strict'
import { test } from 'node:test'
import { restoreColorMode } from '../apps/mobile/src/theme/restore-theme.ts'
import {
  accessibleChartColor,
  accessibleTeamColor,
  contrastRatio,
} from '../packages/brand/src/team-color.ts'
import { palette } from '../packages/brand/src/tokens.ts'

test('theme restoration waits for saved preference and native appearance', async () => {
  let finishRead!: (value: string) => void
  let finishApply!: () => void
  let ready = false
  const applied: string[] = []
  const restored = restoreColorMode(
    () =>
      new Promise((resolve) => {
        finishRead = resolve
      }),
    (mode) => {
      applied.push(mode)
      return new Promise((resolve) => {
        finishApply = resolve
      })
    }
  ).then((mode) => {
    ready = true
    return mode
  })
  assert.equal(ready, false)
  finishRead('dark')
  await new Promise((resolve) => setImmediate(resolve))
  assert.deepEqual(applied, ['dark'])
  assert.equal(ready, false)
  finishApply()
  assert.equal(await restored, 'dark')
})

test('missing/corrupt preferences and unavailable storage fall back safely', async () => {
  for (const saved of [null, 'invalid', 'light']) {
    assert.equal(
      await restoreColorMode(
        async () => saved,
        async () => {}
      ),
      'light'
    )
  }
  assert.equal(
    await restoreColorMode(
      async () => {
        throw new Error('storage unavailable')
      },
      async () => {}
    ),
    'light'
  )
  assert.equal(
    await restoreColorMode(
      async () => 'dark',
      async () => {
        throw new Error('native unavailable')
      }
    ),
    'dark'
  )
})

test('chart strokes remain visible on light and dark canvases without changing accessible colors', () => {
  for (const mode of ['light', 'dark'] as const) {
    for (const color of [
      '#AF1E2D',
      '#005A9C',
      '#FFFFFF',
      '#000000',
      '#FFD23F',
      '#23963F',
      '#0C0E14',
    ]) {
      const stroke = accessibleChartColor(color, palette[mode].bg)
      assert.ok(
        contrastRatio(stroke, palette[mode].bg) >= 3,
        `${mode}: ${stroke}`
      )
      if (contrastRatio(color, palette[mode].bg) >= 3)
        assert.equal(stroke, color)
      assert.ok(contrastRatio('#FFFFFF', accessibleTeamColor(color)) >= 4.5)
    }
  }
})

test('inverted card copy and sell spinner use readable foreground colors', () => {
  for (const mode of ['light', 'dark'] as const) {
    assert.ok(contrastRatio(palette[mode].onInk, palette[mode].ink) >= 4.5)
    for (const token of ['text', 'text2', 'text3'] as const) {
      for (const surface of ['bg', 'surface', 'surface2'] as const) {
        assert.ok(
          contrastRatio(palette[mode][token], palette[mode][surface]) >= 4.5,
          `${mode} ${token} on ${surface}`
        )
      }
    }
  }
})
