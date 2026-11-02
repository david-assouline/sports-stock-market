import { coinsLabel, radius } from '@sporty/brand'
import { router } from 'expo-router'
import { Pressable, View } from 'react-native'

import { Coins } from '@/components/coin'
import { Text } from '@/components/text'
import { type RankNeighbor, useRankNeighbor } from '@/lib/social'
import { useTheme } from '@/theme/theme'

/** Home: "◆14.20 to pass Jordan · #23 this week". Nothing at #1. */
export function RankStrip() {
  const neighbor = useRankNeighbor()
  return neighbor.data ? <RankStripView neighbor={neighbor.data} /> : null
}

export function RankStripView({ neighbor: r }: { neighbor: RankNeighbor }) {
  const { c } = useTheme()
  if (!r.next) return null
  const { next } = r
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${coinsLabel(next.coinsToPass)} to pass ${next.username}. You're number ${r.myRank} this week. View ranks`}
      onPress={() => router.push('/ranks')}
      style={{
        minHeight: 44,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        paddingHorizontal: 14,
        paddingVertical: 10,
        borderRadius: radius.card,
        backgroundColor: c.surface,
      }}
    >
      <View
        style={{
          flex: 1,
          flexDirection: 'row',
          flexWrap: 'wrap',
          alignItems: 'center',
          columnGap: 5,
        }}
      >
        <Coins
          value={next.coinsToPass}
          variant="label"
          weight="700"
          decimals={2}
        />
        <Text variant="label" weight="700" numberOfLines={1}>
          to pass {next.username}
        </Text>
      </View>
      <Text variant="caption" color={c.text3}>
        #{r.myRank} this week →
      </Text>
    </Pressable>
  )
}
