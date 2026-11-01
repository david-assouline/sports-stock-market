import { canBuyAt, SPORT_EMOJI, sportName } from '@sporty/brand'
import { router } from 'expo-router'
import { useMemo, useState } from 'react'
import { Pressable, ScrollView, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { TeamTile } from '@/components/team-tile'
import { trackEvent } from '@/lib/analytics'
import { Text } from '@/components/text'
import { Segmented, StateNote } from '@/components/ui'
import { useMarket } from '@/lib/queries'
import { useTheme } from '@/theme/theme'

const SPORTS = ['NFL', 'NBA', 'NHL', 'MLB'] as const
type Sport = (typeof SPORTS)[number]

/** A guest's first pick: one sport at a time, a grid of crests, one tap. */
export default function FirstTeamScreen() {
  const { c } = useTheme()
  const insets = useSafeAreaInsets()
  const market = useMarket(true)
  const [picked, setSport] = useState<Sport>('NFL')
  // Only sports with a team open to buy: one between seasons would show an
  // empty grid on a guest's very first screen.
  const sports = useMemo(
    () =>
      market.data
        ? SPORTS.filter((s) =>
            market.data?.some(
              (t) => t.league === s && !t.isLocked && canBuyAt(t.price)
            )
          )
        : SPORTS,
    [market.data]
  )
  const sport = sports.includes(picked) ? picked : (sports[0] ?? picked)
  const teams = useMemo(
    () =>
      (market.data ?? [])
        .filter((t) => t.league === sport && !t.isLocked && canBuyAt(t.price))
        .sort((a, b) => a.teamName.localeCompare(b.teamName)),
    [market.data, sport]
  )

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: c.bg }}
      contentContainerStyle={{
        paddingHorizontal: 22,
        paddingTop: 28,
        paddingBottom: insets.bottom + 24,
        gap: 18,
      }}
    >
      <Text variant="title" weight="800" accessibilityRole="header">
        Who do you root for?
      </Text>
      <Segmented
        options={sports}
        value={sport}
        onChange={setSport}
        labels={SPORT_EMOJI}
        accessibilityLabel={sportName}
      />
      {market.data === undefined ? (
        <StateNote
          loading={market.loading}
          error={market.error}
          onRetry={market.refresh}
          retrying={market.refreshing}
        />
      ) : teams.length === 0 ? (
        <StateNote empty={`No ${sportName(sport)} teams are open right now.`} />
      ) : (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', rowGap: 16 }}>
          {teams.map((t) => (
            <Pressable
              key={t.id}
              accessibilityRole="button"
              accessibilityLabel={t.fullName}
              onPress={() => {
                void trackEvent({
                  name: 'first_team_picked',
                  sport: sportName(sport),
                })
                router.replace({
                  pathname: '/trade',
                  params: { id: t.id, side: 'buy' },
                })
              }}
              style={({ pressed }) => ({
                width: '25%',
                alignItems: 'center',
                gap: 4,
                opacity: pressed ? 0.6 : 1,
              })}
            >
              <TeamTile
                ticker={t.ticker}
                color={t.color}
                league={t.league}
                secondary={t.secondaryColor}
                size={52}
              />
              <Text
                variant="caption"
                color={c.text2}
                numberOfLines={1}
                align="center"
              >
                {t.teamName}
              </Text>
            </Pressable>
          ))}
        </View>
      )}
    </ScrollView>
  )
}
