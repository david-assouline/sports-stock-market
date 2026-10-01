import { View } from 'react-native'
import { Text } from '@/components/text'
import { StateNote } from '@/components/ui'
import { useTeamGame } from '@/lib/investing'
import { useTheme } from '@/theme/theme'

export function TeamGameCard({ teamId }: { teamId: string }) {
  const { c } = useTheme()
  const query = useTeamGame(teamId)
  const game = query.data
  if (query.loading || query.error)
    return <StateNote loading={query.loading} error={query.error} />
  if (!game) return <StateNote empty="No upcoming game on the schedule yet." />
  const started = Date.parse(game.commence_time) <= game.checked_at
  const freshScore =
    game.last_update &&
    game.checked_at - Date.parse(game.last_update) < 15 * 60_000
  return (
    <View
      style={{
        backgroundColor: c.surface,
        borderRadius: 16,
        padding: 16,
        gap: 8,
      }}
    >
      <Text variant="caption" color={c.text3}>
        {started ? 'Game started' : 'Next game'}
      </Text>
      <Text variant="label">
        {game.away_team} at {game.home_team}
      </Text>
      <Text variant="caption" color={c.text2}>
        {new Date(game.commence_time).toLocaleString(undefined, {
          weekday: 'short',
          month: 'short',
          day: 'numeric',
          hour: 'numeric',
          minute: '2-digit',
        })}
      </Text>
      {started && game.scores?.length ? (
        <View style={{ gap: 4 }}>
          {game.scores.map((score) => (
            <Text key={score.name} variant="label">
              {score.name} · {score.score}
            </Text>
          ))}
          <Text variant="caption" color={c.text3}>
            {freshScore
              ? 'Latest reported score'
              : 'Last reported score · may be outdated'}
          </Text>
        </View>
      ) : null}
      <Text variant="caption" color={c.text3}>
        Schedule updated{' '}
        {new Date(game.updated_at).toLocaleString(undefined, {
          month: 'short',
          day: 'numeric',
          hour: 'numeric',
          minute: '2-digit',
        })}
      </Text>
    </View>
  )
}
