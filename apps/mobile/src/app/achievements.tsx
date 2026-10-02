import { View } from 'react-native'
import { BackHeader, Screen, StreakChip } from '@/components/ui'
import { Text } from '@/components/text'
import { GameProgress } from '@/components/game-progress'
import { useGame } from '@/lib/game'
import { useTheme } from '@/theme/theme'

export default function AchievementsScreen() {
  const game = useGame()
  const { c } = useTheme()
  return (
    <Screen onRefresh={() => game.refresh(true)}>
      <BackHeader />
      <Text variant="title" weight="800">
        Your game
      </Text>
      {game.data ? (
        <View style={{ gap: 10 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <StreakChip days={game.data.streak} />
            <Text variant="caption" color={c.text2}>
              Best: {game.data.best_streak}{' '}
              {game.data.best_streak === 1 ? 'day' : 'days'}
            </Text>
          </View>
          <Text variant="caption" color={c.text2}>
            {game.data.opened_today
              ? 'You’re in for today. Come back tomorrow to keep it going.'
              : game.data.at_risk
                ? 'Open today to keep your streak going.'
                : 'Open the app to start your streak.'}{' '}
            Daily visits earn 5 SC.
          </Text>
          <Text variant="caption" color={c.text3}>
            Your game calendar:{' '}
            {game.data.timezone.split('/').pop()?.replaceAll('_', ' ')} time. It
            stays fixed when you travel.
          </Text>
        </View>
      ) : null}
      <GameProgress full />
    </Screen>
  )
}
