import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import {
  ActivationCohorts,
  cohortSchema,
} from '../src/app/admin/activation-cohorts'

test('admin cohorts parse RPC rows and show rates only where eligible', () => {
  const rows = [
    {
      week_start: '2026-10-26',
      accounts: 3,
      onboarded: 3,
      traded_24h: 2,
      traded_ever: '2',
      d1_eligible: 2,
      d1_returned: 1,
      d7_eligible: 0,
      d7_returned: 0,
    },
    {
      week_start: '2026-10-12',
      accounts: 0,
      onboarded: 0,
      traded_24h: 0,
      traded_ever: 0,
      d1_eligible: 0,
      d1_returned: 0,
      d7_eligible: 0,
      d7_returned: 0,
    },
  ]
  const cohorts = rows.map((row) => cohortSchema.parse(row))
  const html = renderToStaticMarkup(
    createElement(ActivationCohorts, { cohorts })
  )
  assert.match(html, /Oct 26/)
  assert.match(html, /2 <span[^>]*>67%<\/span>/)
  assert.match(html, /1\/2 <span[^>]*>50%<\/span>/)
  assert.match(html, /0\/0 <span[^>]*>–<\/span>/)
  assert.doesNotMatch(html, /NaN|Infinity/)
  assert.throws(() => cohortSchema.parse({ ...rows[0], accounts: -1 }))
})

test('admin cohorts show the load error instead of an empty table', () => {
  const html = renderToStaticMarkup(
    createElement(ActivationCohorts, { cohorts: [], error: 'Couldn’t load' })
  )
  assert.match(html, /Couldn’t load/)
  assert.doesNotMatch(html, /<table/)
})
