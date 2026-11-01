import { radius } from '@sporty/brand'
import { router } from 'expo-router'
import { Pressable, View } from 'react-native'

import { Coins } from '@/components/coin'
import { GameProgress } from '@/components/game-progress'
import { Icon } from '@/components/icon'
import { Text } from '@/components/text'
import { TradeUp } from '@/components/trade-up'
import { BackHeader, Screen } from '@/components/ui'
import { useGame } from '@/lib/game'
import { luckLabel } from '@/lib/gift-odds'
import { useTheme } from '@/theme/theme'

export default function AchievementsScreen() {
  const game = useGame()
  const { c } = useTheme()
  const data = game.data
  const freezes = data?.freezes ?? 0
  const luck = luckLabel(data?.luck)
  return (
    <Screen onRefresh={() => game.refresh(true)}>
      <BackHeader />
      <Text variant="title" weight="800">
        Your game
      </Text>
      {data ? (
        <View
          accessibilityLabel={`${data.streak}-day streak, best ${data.best_streak}, ${freezes} ${freezes === 1 ? 'freeze' : 'freezes'}`}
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
            }}
          >
            <Text variant="overline" color={c.text3}>
              Streak
            </Text>
            <Text variant="overline" color={c.text3}>
              Best {data.best_streak}
            </Text>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <Icon name="flame" size={34} color={c.trophy} strokeWidth={2.4} />
            <Text variant="hero" weight="800">
              {data.streak}
            </Text>
            <Text
              variant="label"
              weight="700"
              color={c.text2}
              style={{ alignSelf: 'flex-end', marginBottom: 8, flex: 1 }}
            >
              {data.streak === 1 ? 'day' : 'days'}
            </Text>
            {/* Freezes held: each one covers a missed day. */}
            <View
              style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}
            >
              <Icon
                name="snowflake"
                size={18}
                color={freezes > 0 ? c.text : c.text3}
              />
              <Text
                variant="label"
                weight="700"
                color={freezes > 0 ? c.text : c.text3}
              >
                {freezes}
              </Text>
            </View>
          </View>
          <Text variant="caption" color={c.text3}>
            {data.repair
              ? `Open ${data.repair.due} to get your ${data.repair.streak}-day streak back.`
              : data.opened_today
                ? 'You’re in for today.'
                : data.at_risk
                  ? 'Open today to keep it going.'
                  : data.streak > 0
                    ? 'A freeze covers today if you miss it.'
                    : 'Open the app to start your streak.'}{' '}
            Every 7th day earns a freeze and a double share.
          </Text>
          {luck ? (
            <View
              style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}
            >
              <Icon name="gift" size={14} color={c.text2} />
              <Text variant="caption" color={c.text2}>
                {luck}
              </Text>
            </View>
          ) : null}
          <View style={{ height: 1, backgroundColor: c.bg }} />
          <View
            style={{
              flexDirection: 'row',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: 12,
            }}
          >
            <Text variant="overline" color={c.text3} style={{ flex: 1 }}>
              Game rewards earned
            </Text>
            <Coins value={data.earned} variant="headline" weight="800" />
          </View>
        </View>
      ) : null}
      <TradeUp />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Season album"
        onPress={() => router.push('/album')}
        style={{
          minHeight: 56,
          padding: 16,
          borderRadius: radius.card,
          backgroundColor: c.surface,
          flexDirection: 'row',
          alignItems: 'center',
          gap: 12,
        }}
      >
        <Icon name="trophy" size={20} color={c.text} />
        <View style={{ flex: 1, gap: 2 }}>
          <Text variant="label" weight="700">
            Season album
          </Text>
          <Text variant="caption" color={c.text3}>
            Hold a whole division at once for a gift.
          </Text>
        </View>
        <Icon name="chevron-right" size={18} color={c.text3} />
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Your week in review"
        onPress={() => router.push('/recap')}
        style={{
          minHeight: 56,
          padding: 16,
          borderRadius: radius.card,
          backgroundColor: c.surface,
          flexDirection: 'row',
          alignItems: 'center',
          gap: 12,
        }}
      >
        <Icon name="ranks" size={20} color={c.text} />
        <View style={{ flex: 1, gap: 2 }}>
          <Text variant="label" weight="700">
            Your week
          </Text>
          <Text variant="caption" color={c.text3}>
            Last week&apos;s change, best team, rank and calls.
          </Text>
        </View>
        <Icon name="chevron-right" size={18} color={c.text3} />
      </Pressable>
      <GameProgress full />
      {data?.quest_badges?.length ? (
        <View style={{ gap: 10 }}>
          <Text variant="headline">Quest badges</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {data.quest_badges.map((month) => (
              <View
                key={month}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 6,
                  paddingHorizontal: 12,
                  paddingVertical: 6,
                  borderRadius: radius.chip,
                  backgroundColor: c.trophy,
                }}
              >
                <Icon name="badge" size={14} color={c.onTrophy} />
                <Text variant="caption" weight="700" color={c.onTrophy}>
                  {monthLabel(month)}
                </Text>
              </View>
            ))}
          </View>
        </View>
      ) : null}
    </Screen>
  )
}

/** "2026-10" → "Oct 2026". */
function monthLabel(month: string) {
  const [y, m] = month.split('-').map(Number)
  if (!y || !m) return month
  return new Date(Date.UTC(y, m - 1, 15)).toLocaleDateString(undefined, {
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  })
}
