import AsyncStorage from '@react-native-async-storage/async-storage'
import { radius } from '@sporty/brand'
import * as Haptics from 'expo-haptics'
import { router } from 'expo-router'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { AccessibilityInfo, Animated, Pressable, View } from 'react-native'
import { useReducedMotion } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { Icon } from '@/components/icon'
import { Text } from '@/components/text'
import type { GameEvent } from '@/lib/game'
import { useTheme } from '@/theme/theme'

const SHOW_MS = 4000
const REMEMBERED = 100

interface Toast {
  key: string
  kind: 'challenge' | 'badge'
  name: string
  /** Shares across this reward's gifts. */
  gifts: number
}

/** "badge:streak-7:2" and "badge:streak-7" are the same reward. */
function rewardKey(key: string) {
  const parts = key.split(':')
  return parts[0] === 'badge'
    ? parts.slice(0, 2).join(':')
    : parts.slice(0, 3).join(':')
}

/**
 * A banner over any screen when a challenge or badge is earned, once per
 * reward. Tapping it goes to the progress page, where the gift chip waits.
 */
export function RewardToast({
  uid,
  events,
}: {
  uid: string
  events: GameEvent[]
}) {
  const { c } = useTheme()
  const insets = useSafeAreaInsets()
  const [slide] = useState(() => new Animated.Value(0))
  const reduceMotion = useReducedMotion()
  // Rewards already announced, kept across launches so each shows once.
  const [shown, setShown] = useState<string[] | null>(null)
  const storageKey = `reward-toasts:${uid}`

  // The first earned reward still waiting on its chip that was not announced.
  const next = useMemo(() => {
    if (!shown) return undefined
    const pending = new Map<string, Toast>()
    for (const e of events)
      if (
        e.share &&
        e.claimed === false &&
        e.key &&
        (e.kind === 'challenge' || e.kind === 'badge')
      ) {
        const key = rewardKey(e.key)
        pending.set(key, {
          key,
          kind: e.kind,
          name: e.name,
          gifts: (pending.get(key)?.gifts ?? 0) + (e.share.quantity || 1),
        })
      }
    return [...pending.values()].find((t) => !shown.includes(t.key))
  }, [events, shown])

  useEffect(() => {
    let active = true
    void AsyncStorage.getItem(storageKey)
      .then((raw) => {
        if (!active) return
        const list: unknown = raw ? JSON.parse(raw) : []
        setShown(
          Array.isArray(list)
            ? list.filter((k): k is string => typeof k === 'string')
            : []
        )
      })
      .catch(() => {
        if (active) setShown([])
      })
    return () => {
      active = false
    }
  }, [storageKey])

  const toast = next ?? null
  const toastKey = toast?.key
  const announcement = toast
    ? `${toast.kind === 'challenge' ? 'Challenge complete' : 'Badge earned'}: ${toast.name}`
    : undefined
  const markShown = useCallback(
    (key: string) => {
      setShown((old) => {
        const list = [...(old ?? []), key].slice(-REMEMBERED)
        void AsyncStorage.setItem(storageKey, JSON.stringify(list)).catch(
          () => {}
        )
        return list
      })
    },
    [storageKey]
  )

  useEffect(() => {
    if (!toastKey) return
    void Haptics.notificationAsync(
      Haptics.NotificationFeedbackType.Success
    ).catch(() => {})
    if (announcement) AccessibilityInfo.announceForAccessibility(announcement)
    slide.setValue(0)
    const anim = Animated.sequence([
      reduceMotion
        ? Animated.timing(slide, {
            toValue: 1,
            duration: 200,
            useNativeDriver: true,
          })
        : Animated.spring(slide, {
            toValue: 1,
            friction: 7,
            useNativeDriver: true,
          }),
      Animated.delay(SHOW_MS),
      Animated.timing(slide, {
        toValue: 0,
        duration: 220,
        useNativeDriver: true,
      }),
    ])
    anim.start(({ finished }) => {
      if (finished) markShown(toastKey)
    })
    return () => anim.stop()
  }, [toastKey, announcement, slide, markShown, reduceMotion])

  if (!toast) return null
  return (
    <Animated.View
      pointerEvents="box-none"
      style={{
        position: 'absolute',
        top: insets.top + 8,
        left: 16,
        right: 16,
        opacity: slide,
        transform: [
          {
            translateY: slide.interpolate({
              inputRange: [0, 1],
              outputRange: [reduceMotion ? 0 : -120, 0],
            }),
          },
        ],
      }}
    >
      <Pressable
        testID="reward-toast"
        accessibilityRole="button"
        accessibilityLabel={`${toast.kind === 'challenge' ? 'Challenge complete' : 'Badge earned'}: ${toast.name}. View your gifts`}
        onPress={() => {
          markShown(toast.key)
          router.push('/achievements')
        }}
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: 12,
          paddingVertical: 12,
          paddingHorizontal: 16,
          borderRadius: radius.card,
          backgroundColor: c.trophy,
          shadowColor: '#000',
          shadowOpacity: 0.18,
          shadowRadius: 12,
          shadowOffset: { width: 0, height: 6 },
          elevation: 6,
        }}
      >
        <Icon
          name={toast.kind === 'challenge' ? 'trophy' : 'badge'}
          size={26}
          color={c.onTrophy}
        />
        <View style={{ flex: 1, gap: 2 }}>
          <Text variant="overline" color={c.onTrophy}>
            {toast.kind === 'challenge' ? 'Challenge complete' : 'Badge earned'}
          </Text>
          <Text variant="label" weight="700" color={c.onTrophy}>
            {toast.name}
          </Text>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}>
          <Icon name="gift" size={15} color={c.onTrophy} strokeWidth={2.4} />
          <Text variant="label" weight="700" color={c.onTrophy}>
            {`×${toast.gifts}`}
          </Text>
        </View>
      </Pressable>
    </Animated.View>
  )
}
