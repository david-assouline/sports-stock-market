import { accessibleTeamColor, radius } from '@sporty/brand'
import { useEffect, useMemo } from 'react'
import { View } from 'react-native'
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated'

import { Coins } from '@/components/coin'
import { Text } from '@/components/text'
import type { MarketTeam } from '@/lib/queries'

const TILE_W = 112
const TILE_H = 68
const GAP = 10
// Seconds for one full loop; slow enough to read a ticker as it passes.
const LOOP_SECONDS = 40
const PLACEHOLDER: null[] = Array.from({ length: 8 }, () => null)

function Tile({ team }: { team: MarketTeam | null }) {
  return (
    <View
      style={{
        width: TILE_W,
        height: TILE_H,
        borderRadius: radius.button,
        padding: 10,
        justifyContent: 'space-between',
        backgroundColor: team
          ? accessibleTeamColor(team.color)
          : 'rgba(255,255,255,0.08)',
      }}
    >
      {team ? (
        <>
          <Text variant="label" weight="800" color="#FFFFFF">
            {team.ticker}
          </Text>
          <Coins
            value={team.price}
            variant="label"
            weight="700"
            color="#FFFFFF"
            coinColor="#FFFFFF"
            decimals={2}
          />
        </>
      ) : null}
    </View>
  )
}

function Row({
  teams,
  reverse,
}: {
  teams: (MarketTeam | null)[]
  reverse?: boolean
}) {
  const reduceMotion = useReducedMotion()
  const stripWidth = teams.length * (TILE_W + GAP)
  const progress = useSharedValue(0)

  useEffect(() => {
    if (reduceMotion) return
    progress.value = 0
    progress.value = withRepeat(
      withTiming(1, { duration: LOOP_SECONDS * 1000, easing: Easing.linear }),
      -1
    )
    return () => cancelAnimation(progress)
  }, [reduceMotion, progress])

  const style = useAnimatedStyle(() => {
    const x = -progress.value * stripWidth
    return {
      transform: [{ translateX: reverse ? -stripWidth - x : x }],
    }
  })

  // Two copies back to back so the loop never shows a gap.
  return (
    <Animated.View style={[{ flexDirection: 'row', gap: GAP }, style]}>
      {[...teams, ...teams].map((team, i) => (
        <Tile key={`${team?.id ?? 'empty'}-${i}`} team={team} />
      ))}
    </Animated.View>
  )
}

/** Two slow rows of live team tiles: the teams bring the color. */
export function TeamMarquee({ teams }: { teams: MarketTeam[] | undefined }) {
  const rows = useMemo(() => {
    if (!teams?.length) return [PLACEHOLDER, PLACEHOLDER]
    // The priciest teams are the best known; alternate them across rows.
    const top = [...teams].sort((a, b) => b.price - a.price).slice(0, 20)
    return [
      top.filter((_, i) => i % 2 === 0),
      top.filter((_, i) => i % 2 === 1),
    ]
  }, [teams])

  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{ gap: GAP, overflow: 'hidden', marginHorizontal: -22 }}
    >
      <Row teams={rows[0] ?? PLACEHOLDER} />
      <Row teams={rows[1] ?? PLACEHOLDER} reverse />
    </View>
  )
}
