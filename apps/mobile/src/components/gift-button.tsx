import { radius } from '@sporty/brand'
import { router } from 'expo-router'
import { useEffect, useRef, useState } from 'react'
import { Animated, Pressable } from 'react-native'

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
  const last = useRef(giftCount)
  useEffect(() => {
    const grew = giftCount > last.current
    last.current = giftCount
    if (!grew) return
    bump.setValue(1)
    Animated.spring(bump, {
      toValue: 0,
      friction: 3,
      tension: 120,
      useNativeDriver: true,
    }).start()
  }, [giftCount, bump])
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
