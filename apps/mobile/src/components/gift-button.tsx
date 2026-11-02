import { radius } from '@sporty/brand'
import { router } from 'expo-router'
import { useEffect, useRef, useState } from 'react'
import { Animated, Pressable, View } from 'react-native'
import { useReducedMotion } from 'react-native-reanimated'

import { Icon } from '@/components/icon'
import { Text } from '@/components/text'
import { useGame } from '@/lib/game'
import { useTheme } from '@/theme/theme'

/** Home's gift box: a count of unopened shares that opens them in turn. */
export function GiftButton() {
  const { c } = useTheme()
  const { giftCount, openGifts } = useGame()
  // Bump the box when a claimed gift lands in it.
  const [bump] = useState(() => new Animated.Value(0))
  const reduceMotion = useReducedMotion()
  const last = useRef(giftCount)
  useEffect(() => {
    const grew = giftCount > last.current
    last.current = giftCount
    if (!grew || reduceMotion) return
    bump.setValue(1)
    Animated.spring(bump, {
      toValue: 0,
      friction: 3,
      tension: 120,
      useNativeDriver: true,
    }).start()
  }, [giftCount, bump, reduceMotion])
  const scale = bump.interpolate({ inputRange: [0, 1], outputRange: [1, 1.35] })
  const label =
    giftCount === 0
      ? 'No gifts waiting. View rewards'
      : giftCount === 1
        ? 'Open 1 gift'
        : `Open ${giftCount} gifts`
  return (
    <Pressable
      testID="gift-button"
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={6}
      onPress={() =>
        giftCount > 0 ? openGifts() : router.push('/achievements')
      }
      style={{
        width: 36,
        height: 36,
        borderRadius: 18,
        backgroundColor: c.surface,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Animated.View style={{ transform: [{ scale }] }}>
        <Icon name="gift" size={19} color={giftCount > 0 ? c.text : c.text3} />
      </Animated.View>
      {giftCount > 0 ? (
        <Animated.View
          style={{
            transform: [{ scale }],
            position: 'absolute',
            top: -4,
            right: -6,
            minWidth: 19,
            height: 19,
            paddingHorizontal: 5,
            borderRadius: radius.pill,
            backgroundColor: c.trophy,
            borderWidth: 2,
            borderColor: c.bg,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Text variant="mono" weight="700" color={c.onTrophy}>
            {giftCount > 99 ? '99+' : giftCount}
          </Text>
        </Animated.View>
      ) : null}
    </Pressable>
  )
}

/**
 * Today's share, front and center on Home until it's opened. The header
 * icon stays for everything else waiting in the inbox.
 */
export function GiftCard() {
  const { c } = useTheme()
  const { gifts, openGifts } = useGame()
  if (!gifts.some((g) => g.kind === 'daily')) return null
  return (
    <Pressable
      testID="gift-card"
      accessibilityRole="button"
      accessibilityLabel="Open today's share"
      onPress={openGifts}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: 14,
        padding: 16,
        borderRadius: radius.card,
        backgroundColor: c.trophySoft,
        opacity: pressed ? 0.8 : 1,
      })}
    >
      <Icon name="gift" size={26} color={c.text} />
      <Text variant="label" weight="700" style={{ flex: 1 }}>
        Today’s share is ready
      </Text>
      <View
        style={{
          paddingHorizontal: 16,
          height: 36,
          borderRadius: radius.pill,
          backgroundColor: c.ink,
          justifyContent: 'center',
        }}
      >
        <Text variant="label" weight="700" color={c.onInk}>
          Open
        </Text>
      </View>
    </Pressable>
  )
}
