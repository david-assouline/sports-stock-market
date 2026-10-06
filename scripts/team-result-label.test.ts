import assert from 'node:assert/strict'
import test from 'node:test'
import {
  teamResultLabel,
  type LatestTeamResult,
} from '../apps/mobile/src/lib/team-result-label'

const game: LatestTeamResult = {
  team_id: 'team',
  id: 'game',
  commence_time: '2026-10-05T20:00:00Z',
  home_team: 'Home Team',
  away_team: 'Away Team',
  scores: [
    { name: 'Home Team', score: '0' },
    { name: 'Away Team', score: '3' },
  ],
}
const teams = [
  { fullName: 'Home Team', ticker: 'HME' },
  { fullName: 'Away Team', ticker: 'AWY' },
]

test('final score uses the selected team perspective, including a genuine zero and opponent', () => {
  const home = teamResultLabel(game, 'Home Team', teams)
  assert.equal(home?.summary, 'L 0–3 vs AWY')
  assert.match(home?.date ?? '', /^Final · /)
  assert.equal(
    teamResultLabel(game, 'away team', teams)?.summary,
    'W 3–0 @ HME'
  )
  assert.equal(
    teamResultLabel(
      {
        ...game,
        scores: [
          { name: 'Home Team', score: '3' },
          { name: 'Away Team', score: '3' },
        ],
      },
      'Home Team',
      []
    )?.summary,
    'T 3–3 vs Away Team'
  )
})

test('missing or invalid scores and unrelated teams never produce a fabricated final result', () => {
  for (const scores of [
    null,
    [],
    [
      { name: 'Home Team', score: '' },
      { name: 'Away Team', score: '3' },
    ],
    [
      { name: 'Home Team', score: '-1' },
      { name: 'Away Team', score: '3' },
    ],
  ]) {
    assert.equal(teamResultLabel({ ...game, scores }, 'Home Team', teams), null)
  }
  assert.equal(teamResultLabel(undefined, 'Home Team', teams), null)
  assert.equal(teamResultLabel(game, 'Another Team', teams), null)
  assert.equal(
    teamResultLabel({ ...game, commence_time: 'invalid' }, 'Home Team', teams),
    null
  )
})
