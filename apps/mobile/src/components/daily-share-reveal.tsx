import { radius, sportName } from '@sporty/brand'
import * as Haptics from 'expo-haptics'
import { useEffect, useRef, useState } from 'react'
import {
  AccessibilityInfo,
  ActivityIndicator,
  Animated,
  Easing,
  Pressable,
  View,
} from 'react-native'

import { Coins } from '@/components/coin'
import { TeamTile } from '@/components/team-tile'
import { Text } from '@/components/text'
import type { DailyShare } from '@/lib/game'
import { trackEvent } from '@/lib/analytics'
import { useTheme } from '@/theme/theme'

// Fixed trajectories keep the burst bounded and stable across renders.
const CONFETTI = Array.from({ length: 20 }, (_, i) => {
  const angle = (i / 20) * Math.PI * 2
  const distance = 85 + (i % 4) * 14
  return {
    x: Math.cos(angle) * distance,
    y: Math.sin(angle) * distance - 35,
    spin: (i % 2 ? 1 : -1) * (180 + (i % 3) * 90),
  }
})

/** The server already granted this share; revealing never awards it a second time. */
export function DailyShareReveal({
  share,
  busy,
  error,
  onContinue,
  onViewTeam,
}: {
  share: DailyShare
  busy: boolean
  error: string | null
  onContinue: () => void
  onViewTeam: () => void
}) {
  const { c } = useTheme()
  const [revealed, setRevealed] = useState(false)
  const [showConfetti, setShowConfetti] = useState(false)
  const [burst] = useState(() => new Animated.Value(0))
  const reduceMotion = useRef(true)
  const [progress] = useState(() => new Animated.Value(0))

  useEffect(() => {
    let active = true
    void AccessibilityInfo.isReduceMotionEnabled()
      .then((value) => {
        if (active) reduceMotion.current = value
      })
      .catch(() => {})
    const sub = AccessibilityInfo.addEventListener(
      'reduceMotionChanged',
      (value) => {
        reduceMotion.current = value
        if (value) {
          progress.stopAnimation()
          progress.setValue(1)
          burst.stopAnimation()
          burst.setValue(1)
        }
      }
    )
    return () => {
      active = false
      sub.remove()
      progress.stopAnimation()
      burst.stopAnimation()
    }
  }, [progress, burst])

  const reveal = () => {
    if (revealed) return
    setRevealed(true)
    void trackEvent({
      name: 'daily_share_revealed',
      sport: sportName(share.league),
    })
    void Haptics.notificationAsync(
      Haptics.NotificationFeedbackType.Success
    ).catch(() => {})
    if (reduceMotion.current) progress.setValue(1)
    else {
      setShowConfetti(true)
      Animated.timing(burst, {
        toValue: 1,
        duration: 1100,
        easing: Easing.linear,
        isInteraction: false,
        useNativeDriver: true,
      }).start()
      Animated.timing(progress, {
        toValue: 1,
        duration: 380,
        useNativeDriver: true,
      }).start()
    }
  }

  return (
    <View style={{ gap: 20 }}>
      <Text variant="overline" color={c.text3} align="center">
        Daily reward
      </Text>
      <Text
        variant="title"
        weight="800"
        align="center"
        accessibilityRole="header"
      >
        {revealed ? 'Today’s free share' : 'Your daily share is ready.'}
      </Text>
      {revealed ? (
        <Animated.View
          accessibilityLiveRegion="polite"
          style={{
            alignItems: 'center',
            gap: 14,
            opacity: progress,
            transform: [
              {
                scale: progress.interpolate({
                  inputRange: [0, 1],
                  outputRange: [0.85, 1],
                }),
              },
            ],
          }}
        >
          <TeamTile
            ticker={share.ticker}
            color={share.color}
            secondary={share.secondary}
            league={share.league}
            size={104}
          />
          <Text variant="headline" weight="700" align="center">
            You got 1 {share.teamName} share
          </Text>
          <View style={{ alignItems: 'center', gap: 4 }}>
            <Coins value={share.value} variant="title" weight="700" />
            <Text variant="caption" color={c.text3} align="center">
              Value when awarded
            </Text>
          </View>
          <Text variant="label" color={c.text2} align="center">
            Added to your portfolio.
          </Text>
        </Animated.View>
      ) : (
        <View style={{ alignItems: 'center', gap: 16 }}>
          <View
            style={{
              width: 132,
              height: 148,
              borderRadius: radius.card,
              backgroundColor: c.trophySoft,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Text
              variant="display"
              weight="800"
              color={c.trophy}
              accessible={false}
            >
              ?
            </Text>
          </View>
          <Text variant="body" color={c.text2} align="center">
            A new team to follow. A share to hold or sell.
          </Text>
        </View>
      )}
      {showConfetti ? (
        <View
          pointerEvents="none"
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          style={{ position: 'absolute', left: '50%', top: 134 }}
        >
          {CONFETTI.map((piece, i) => (
            <Animated.View
              key={i}
              style={{
                position: 'absolute',
                width: i % 3 === 0 ? 7 : 5,
                height: i % 3 === 0 ? 7 : 11,
                borderRadius: i % 3 === 0 ? 4 : 1,
                backgroundColor:
                  i % 3 === 0 ? c.trophy : i % 3 === 1 ? c.text2 : c.text3,
                opacity: burst.interpolate({
                  inputRange: [0, 0.08, 0.65, 1],
                  outputRange: [0, 1, 1, 0],
                }),
                transform: [
                  {
                    translateX: burst.interpolate({
                      inputRange: [0, 0.35, 1],
                      outputRange: [0, piece.x * 0.8, piece.x],
                    }),
                  },
                  {
                    translateY: burst.interpolate({
                      inputRange: [0, 0.35, 1],
                      outputRange: [0, piece.y, piece.y + 110],
                    }),
                  },
                  {
                    rotate: burst.interpolate({
                      inputRange: [0, 1],
                      outputRange: ['0deg', `${piece.spin}deg`],
                    }),
                  },
                ],
              }}
            />
          ))}
        </View>
      ) : null}
      {error ? (
        <Text
          variant="caption"
          color={c.loss}
          align="center"
          accessibilityRole="alert"
        >
          {error}
        </Text>
      ) : null}
      <Pressable
        testID={revealed ? 'daily-share-view-team' : 'daily-share-reveal'}
        accessibilityRole="button"
        accessibilityLabel={revealed ? 'View team' : 'Reveal your daily share'}
        accessibilityState={{ disabled: busy }}
        disabled={busy}
        onPress={revealed ? onViewTeam : reveal}
        style={{
          minHeight: 52,
          backgroundColor: c.ink,
          borderRadius: radius.button,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        {busy ? (
          <ActivityIndicator color={c.onInk} />
        ) : (
          <Text variant="label" weight="700" color={c.onInk}>
            {revealed ? 'View team' : 'Reveal'}
          </Text>
        )}
      </Pressable>
      {revealed ? (
        <Pressable
          testID="daily-share-continue"
          accessibilityRole="button"
          accessibilityLabel="Continue"
          accessibilityState={{ disabled: busy }}
          disabled={busy}
          onPress={onContinue}
          style={{
            minHeight: 44,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Text variant="label" weight="600">
            Continue
          </Text>
        </Pressable>
      ) : null}
    </View>
  )
}
