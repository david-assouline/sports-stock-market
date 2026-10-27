import { radius } from '@sporty/brand'
import { View } from 'react-native'

import { TeamTile } from '@/components/team-tile'
import { Text } from '@/components/text'
import { StateNote } from '@/components/ui'
import { useTeamGame, type TeamGame } from '@/lib/investing'
import { useMarket, type MarketTeam } from '@/lib/queries'
import { useTheme } from '@/theme/theme'

const SCORE_FRESH_MS = 15 * 60_000

/** "Tonight · 8:00 PM", "Tomorrow · 1:00 PM", "Sat, Oct 10 · 4:05 PM". */
export function kickoffLabel(iso: string, now: number): string {
  const start = new Date(iso)
  const time = start.toLocaleTimeString(undefined, {
    hour: 'numeric',
    minute: '2-digit',
  })
  const day = (d: Date) =>
    new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()
  const days = Math.round((day(start) - day(new Date(now))) / 86_400_000)
  if (days === 0)
    return `${start.getHours() >= 17 ? 'Tonight' : 'Today'} · ${time}`
  if (days === 1) return `Tomorrow · ${time}`
  const date = start.toLocaleDateString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  })
  return `${date} · ${time}`
}

function scoreFor(game: TeamGame, name: string): number | null {
  const hit = game.scores?.find((s) => s.name === name)
  const value = hit ? Number(hit.score) : NaN
  return Number.isFinite(value) ? value : null
}

/** Next or current game for a team: both crests, kickoff, live score. */
export function TeamGameCard({ teamId }: { teamId: string }) {
  const { c } = useTheme()
  const query = useTeamGame(teamId)
  const market = useMarket()
  const game = query.data

  if (query.loading || query.error)
    return <StateNote loading={query.loading} error={query.error} />
  if (!game) return <StateNote empty="No upcoming game on the schedule yet." />

  const started = Date.parse(game.commence_time) <= game.checked_at
  const hasScore = started && !!game.scores?.length
  const fresh =
    !!game.last_update &&
    game.checked_at - Date.parse(game.last_update) < SCORE_FRESH_MS

  const byName = new Map(
    (market.data ?? []).map((t) => [t.fullName.toLowerCase(), t] as const)
  )
  const sides = [game.away_team, game.home_team].map((name) => ({
    name,
    team: byName.get(name.toLowerCase()),
    score: hasScore ? scoreFor(game, name) : null,
  }))
  const top = Math.max(...sides.map((s) => s.score ?? -1))
  const tied = sides.every((s) => s.score === top)

  return (
    <View
      accessibilityLabel={`${started ? 'Current game' : 'Next game'}: ${game.away_team} at ${game.home_team}`}
      style={{
        backgroundColor: c.surface,
        borderRadius: radius.card,
        padding: 16,
        gap: 14,
      }}
    >
      <View
        style={{
          flexDirection: 'row',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 8,
        }}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          {started ? (
            <View
              style={{
                width: 6,
                height: 6,
                borderRadius: 3,
                backgroundColor: c.text,
              }}
            />
          ) : null}
          <Text variant="overline" color={started ? c.text : c.text3}>
            {started ? 'Live' : 'Next game'}
          </Text>
        </View>
        {!started ? (
          <Text variant="label" weight="700">
            {kickoffLabel(game.commence_time, game.checked_at)}
          </Text>
        ) : null}
      </View>

      <View style={{ gap: 10 }}>
        {sides.map((side, i) => (
          <SideRow
            key={side.name}
            name={side.name}
            team={side.team}
            isThisTeam={side.team?.id === teamId}
            label={i === 0 ? 'Away' : 'Home'}
            score={side.score}
            leading={side.score !== null && side.score === top && !tied}
          />
        ))}
      </View>

      {hasScore && !fresh ? (
        <Text variant="caption" color={c.text3}>
          Score may be a few minutes behind.
        </Text>
      ) : null}
    </View>
  )
}

function SideRow({
  name,
  team,
  isThisTeam,
  label,
  score,
  leading,
}: {
  name: string
  team: MarketTeam | undefined
  isThisTeam: boolean
  label: string
  score: number | null
  leading: boolean
}) {
  const { c } = useTheme()
  const initials = name
    .split(' ')
    .map((w) => w[0])
    .join('')
    .slice(0, 3)
    .toUpperCase()

  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
      <TeamTile
        ticker={team?.ticker ?? initials}
        color={team?.color ?? c.text3}
        league={team?.league}
        secondary={team?.secondaryColor}
        size={32}
      />
      <Text
        variant="label"
        weight={isThisTeam ? '700' : '500'}
        color={isThisTeam ? c.text : c.text2}
        numberOfLines={1}
        style={{ flex: 1 }}
      >
        {team?.teamName ?? name}
      </Text>
      {score !== null ? (
        <Text
          variant="headline"
          weight={leading ? '800' : '500'}
          color={leading ? c.text : c.text3}
          style={{ fontVariant: ['tabular-nums'] }}
        >
          {score}
        </Text>
      ) : (
        <Text variant="mono" color={c.text3}>
          {label}
        </Text>
      )}
    </View>
  )
}
