import {
  canBuyAt,
  CHAMPION_PAYOUT_PER_SHARE,
  formatOdds,
  radius,
  SPORT_EMOJI,
  sportName,
} from '@sporty/brand'
import { router } from 'expo-router'
import { useMemo, useState } from 'react'
import { Pressable, ScrollView, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { Coins } from '@/components/coin'
import { Button } from '@/components/form'
import { TeamTile } from '@/components/team-tile'
import { trackEvent } from '@/lib/analytics'
import { Text } from '@/components/text'
import { Segmented, StateNote } from '@/components/ui'
import { type MarketTeam, useMarket } from '@/lib/queries'
import { useTheme } from '@/theme/theme'

const SPORTS = ['NFL', 'NBA', 'NHL', 'MLB'] as const
type Sport = (typeof SPORTS)[number]

/**
 * A guest's first pick: one sport at a time, a grid of crests, one tap. The
 * tap shows that team's price and payout before the buy sheet opens, so the
 * game's one rule is learned on a real team.
 */
export default function FirstTeamScreen() {
  const { c } = useTheme()
  const insets = useSafeAreaInsets()
  const market = useMarket(true)
  const [picked, setSport] = useState<Sport>('NFL')
  const [team, setTeam] = useState<MarketTeam | null>(null)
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

  if (team)
    return (
      <PriceLesson
        team={team}
        onBack={() => setTeam(null)}
        onBuy={() =>
          router.replace({
            pathname: '/trade',
            params: { id: team.id, side: 'buy' },
          })
        }
      />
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
                setTeam(t)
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

/** "Costs 8.07, pays 100 if they win it all": the price rule on one team. */
function PriceLesson({
  team,
  onBack,
  onBuy,
}: {
  team: MarketTeam
  onBack: () => void
  onBuy: () => void
}) {
  const { c } = useTheme()
  const insets = useSafeAreaInsets()
  const times = Math.floor(CHAMPION_PAYOUT_PER_SHARE / team.price)
  return (
    <View
      style={{
        flex: 1,
        backgroundColor: c.bg,
        paddingHorizontal: 22,
        paddingTop: 28,
        paddingBottom: insets.bottom + 16,
        gap: 18,
      }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <TeamTile
          ticker={team.ticker}
          color={team.color}
          league={team.league}
          secondary={team.secondaryColor}
          size={52}
        />
        <Text variant="title" weight="800" accessibilityRole="header">
          How the {team.teamName} pay
        </Text>
      </View>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        {[
          { label: 'A share costs', value: team.price, decimals: 2 },
          {
            label: 'Pays if they win it all',
            value: CHAMPION_PAYOUT_PER_SHARE,
            decimals: 0,
          },
        ].map(({ label, value, decimals }) => (
          <View
            key={label}
            style={{
              flex: 1,
              borderRadius: radius.card,
              backgroundColor: c.surface,
              padding: 16,
              gap: 6,
            }}
          >
            <Text variant="caption" color={c.text2}>
              {label}
            </Text>
            <Coins
              value={value}
              variant="title"
              weight="800"
              decimals={decimals}
            />
          </View>
        ))}
      </View>
      <Text variant="body" color={c.text2}>
        {times >= 2 ? `That's ${times}× back if they're champions. ` : ''}
        The price follows their championship odds (now{' '}
        {formatOdds(team.probability)}), so it rises when they win and falls
        when they lose. Sell whenever you like, outside game time.
      </Text>
      <View style={{ marginTop: 'auto', gap: 6 }}>
        <Button label={`Back the ${team.teamName}`} onPress={onBuy} />
        <Button label="Pick another team" variant="plain" onPress={onBack} />
      </View>
    </View>
  )
}
