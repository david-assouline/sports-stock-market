import { radius } from '@sporty/brand'
import { View } from 'react-native'

import { Coin, Coins } from '@/components/coin'
import { GameProgress } from '@/components/game-progress'
import { Icon } from '@/components/icon'
import { Text } from '@/components/text'
import { BackHeader, Screen } from '@/components/ui'
import { useGame } from '@/lib/game'
import { useTheme } from '@/theme/theme'

const DAILY_VISIT_REWARD = 5

export default function AchievementsScreen() {
  const game = useGame()
  const { c } = useTheme()
  const data = game.data
  return (
    <Screen onRefresh={() => game.refresh(true)}>
      <BackHeader />
      <Text variant="title" weight="800">
        Your game
      </Text>
      {data ? (
        <View
          accessibilityLabel={`${data.streak}-day streak, best ${data.best_streak}`}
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
              style={{ alignSelf: 'flex-end', marginBottom: 8 }}
            >
              {data.streak === 1 ? 'day' : 'days'}
            </Text>
          </View>
          <Text variant="caption" color={c.text3}>
            {data.opened_today
              ? 'You’re in for today.'
              : data.at_risk
                ? 'Open today to keep it going.'
                : 'Open the app to start your streak.'}{' '}
            Daily visits earn <Coin size={10} color={c.text3} />
            {DAILY_VISIT_REWARD}.
          </Text>
          <View style={{ height: 1, backgroundColor: c.bg }} />
          <View
            style={{
              flexDirection: 'row',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: 12,
            }}
          >
            <Text variant="overline" color={c.text3}>
              Game rewards earned
            </Text>
            <Coins value={data.earned} variant="headline" weight="800" />
          </View>
        </View>
      ) : null}
      <GameProgress full />
    </Screen>
  )
}
