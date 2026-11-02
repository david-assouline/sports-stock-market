import { radius, sportEmoji, sportName } from '@sporty/brand'
import { router } from 'expo-router'
import { Pressable, View } from 'react-native'

import { Icon } from '@/components/icon'
import { Text } from '@/components/text'
import { seriesLine, useLivePlayoffs, usePlayoffs } from '@/lib/playoffs'
import type { League } from '@/lib/queries'
import { useTheme } from '@/theme/theme'

function LinkCard({
  label,
  detail,
  onPress,
}: {
  label: string
  detail: string
  onPress: () => void
}) {
  const { c } = useTheme()
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${label}. ${detail}`}
      onPress={onPress}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        padding: 14,
        borderRadius: radius.card,
        backgroundColor: c.surface,
        opacity: pressed ? 0.85 : 1,
      })}
    >
      <View style={{ flex: 1, gap: 2 }}>
        <Text variant="label" weight="700">
          {label}
        </Text>
        <Text variant="caption" color={c.text2}>
          {detail}
        </Text>
      </View>
      <Icon name="chevron-right" size={18} color={c.text3} />
    </Pressable>
  )
}

const open = (sport: League) =>
  router.push({ pathname: '/playoffs/[sport]', params: { sport } })

/** Market: a link to each sport whose playoffs are on (in the filter). */
export function LivePlayoffLinks({ league }: { league: string }) {
  const live = useLivePlayoffs()
  const sports = (live.data ?? []).filter(
    (s) => league === 'All' || s === league
  )
  if (sports.length === 0) return null
  return (
    <View style={{ gap: 10 }}>
      {sports.map((s) => (
        <LinkCard
          key={s}
          label={`${sportEmoji(s)} ${sportName(s)} playoffs`}
          detail="Every series, with both teams' prices"
          onPress={() => open(s)}
        />
      ))}
    </View>
  )
}

/** Team page: the team's current series while its sport is in the playoffs. */
export function TeamSeriesLink({
  teamId,
  league,
}: {
  teamId: string
  league: League
}) {
  const live = useLivePlayoffs()
  const on = !!live.data?.includes(league)
  const playoffs = usePlayoffs(on ? league : undefined)
  const series = playoffs.data?.series.find((s) =>
    s.teams.some((t) => t.id === teamId)
  )
  if (!on || !series) return null
  const opponent = series.teams.find((t) => t.id !== teamId)
  return (
    <LinkCard
      label={`Playoffs${opponent ? ` vs ${opponent.teamName ?? opponent.name}` : ''}`}
      detail={seriesLine(series)}
      onPress={() => open(league)}
    />
  )
}
