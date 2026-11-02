import { AVATARS, knownAvatar, type AvatarKey } from '@/lib/account'
import { formatPercent, radius } from '@sporty/brand'
import { router } from 'expo-router'
import type { ReactNode } from 'react'
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  View,
  type ScrollViewProps,
  type ViewStyle,
} from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { useTabBarClearance } from '@/components/floating-tab-bar'
import { Icon } from '@/components/icon'
import { Text } from '@/components/text'
import { flairBadge, frameColor } from '@/lib/cosmetic-look'
import { useWorn } from '@/lib/cosmetics'
import { useOptionalGame } from '@/lib/game'
import { useTheme } from '@/theme/theme'

/** Scrolling tab screen: safe-area top, 22px gutters, clears the floating bar. */
export function Screen({
  children,
  refreshing,
  onRefresh,
  onScroll,
}: {
  children: ReactNode
  refreshing?: boolean
  onRefresh?: () => void
  onScroll?: ScrollViewProps['onScroll']
}) {
  const { c } = useTheme()
  const insets = useSafeAreaInsets()
  const bottom = useTabBarClearance()
  return (
    <ScrollView
      onScroll={onScroll}
      scrollEventThrottle={onScroll ? 32 : undefined}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      automaticallyAdjustKeyboardInsets
      style={{ flex: 1, backgroundColor: c.bg }}
      contentContainerStyle={{
        paddingTop: insets.top + 12,
        paddingHorizontal: 22,
        paddingBottom: bottom,
        gap: 16,
      }}
      showsVerticalScrollIndicator={false}
      refreshControl={
        onRefresh ? (
          <RefreshControl
            refreshing={!!refreshing}
            onRefresh={onRefresh}
            tintColor={c.text3}
          />
        ) : undefined
      }
    >
      {children}
    </ScrollView>
  )
}

/** Loading / error / empty placeholder inside a screen. */
export function StateNote({
  loading,
  error,
  empty,
  onRetry,
  retrying,
  stale,
}: {
  loading?: boolean
  error?: string | null
  empty?: string
  onRetry?: () => void
  retrying?: boolean
  stale?: boolean
}) {
  const { c } = useTheme()
  if (loading)
    return <ActivityIndicator color={c.text3} style={{ paddingVertical: 32 }} />
  const text = error ?? empty
  if (!text) return null
  return (
    <View
      accessibilityLiveRegion="polite"
      style={{
        borderRadius: radius.card,
        backgroundColor: c.surface,
        padding: 18,
        gap: 8,
      }}
    >
      <Text variant="body" color={error ? c.loss : c.text2} align="center">
        {stale && error ? 'Showing last loaded data. ' : ''}
        {text}
      </Text>
      {error && onRetry ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Retry loading"
          accessibilityState={{ disabled: !!retrying }}
          disabled={retrying}
          onPress={onRetry}
          style={{
            minHeight: 44,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Text variant="label" weight="700" color={c.text}>
            {retrying ? 'Retrying…' : 'Retry'}
          </Text>
        </Pressable>
      ) : null}
    </View>
  )
}

/** Surface-tinted card. No borders, no shadows (brand rule). */
export function Card({
  children,
  style,
}: {
  children: ReactNode
  style?: ViewStyle
}) {
  const { c } = useTheme()
  return (
    <View
      style={[
        { borderRadius: radius.card, backgroundColor: c.surface, padding: 16 },
        style,
      ]}
    >
      {children}
    </View>
  )
}

export function Segmented<T extends string>({
  options,
  value,
  onChange,
  labels,
  accessibilityLabel,
}: {
  options: readonly T[]
  value: T
  onChange: (v: T) => void
  /** Visible text per option; the option itself stays the accessibility label. */
  labels?: Partial<Record<T, string>>
  /** Spoken label per option, when the option value isn't fit to read aloud. */
  accessibilityLabel?: (option: T) => string
}) {
  const { c } = useTheme()
  return (
    <View
      accessibilityRole="tablist"
      style={{
        flexDirection: 'row',
        padding: 4,
        borderRadius: 14,
        backgroundColor: c.surface,
      }}
    >
      {options.map((o) => {
        const active = o === value
        return (
          <Pressable
            key={o}
            accessibilityRole="tab"
            accessibilityLabel={accessibilityLabel?.(o) ?? o}
            accessibilityState={{ selected: active }}
            onPress={() => onChange(o)}
            // 40pt segment, 44pt touch target.
            hitSlop={{ top: 2, bottom: 2 }}
            style={{
              flex: 1,
              minHeight: 40,
              alignItems: 'center',
              justifyContent: 'center',
              borderRadius: 10,
              backgroundColor: active ? c.bg : 'transparent',
            }}
          >
            <Text
              variant="label"
              weight="600"
              color={active ? c.text : c.text3}
            >
              {labels?.[o] ?? o}
            </Text>
          </Pressable>
        )
      })}
    </View>
  )
}

export function FilterChips<T extends string>({
  options,
  value,
  onChange,
}: {
  options: readonly T[]
  value: T
  onChange: (v: T) => void
}) {
  const { c } = useTheme()
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={{ gap: 8 }}
    >
      {options.map((o) => {
        const active = o === value
        return (
          <Pressable
            key={o}
            accessibilityRole="button"
            accessibilityState={{ selected: active }}
            onPress={() => onChange(o)}
            hitSlop={{ top: 2, bottom: 2 }}
            style={{
              minHeight: 40,
              paddingHorizontal: 16,
              justifyContent: 'center',
              borderRadius: radius.pill,
              backgroundColor: active ? c.ink : c.surface,
            }}
          >
            <Text
              variant="label"
              weight="600"
              color={active ? c.onInk : c.text}
            >
              {o}
            </Text>
          </Pressable>
        )
      })}
    </ScrollView>
  )
}

/** % change chip in gain/loss color. */
export function ChangeChip({
  pct,
  onColor,
}: {
  pct: number
  onColor?: boolean
}) {
  const { c } = useTheme()
  // Green is for gains only: a flat move (0.00% once rounded) stays neutral.
  const flat = Math.round(pct * 100) === 0
  const up = pct > 0
  return (
    <View
      style={{
        alignSelf: 'flex-start',
        paddingHorizontal: 8,
        paddingVertical: 3,
        borderRadius: radius.chip,
        backgroundColor: onColor
          ? '#FFFFFF'
          : flat
            ? c.surface
            : up
              ? c.gainSoft
              : c.lossSoft,
      }}
    >
      <Text
        variant="mono"
        color={
          flat
            ? onColor
              ? '#5D6270'
              : c.text3
            : onColor
              ? up
                ? '#146A2C'
                : '#A1330A'
              : up
                ? c.gain
                : c.loss
        }
      >
        {flat ? '' : up ? '▲ ' : '▼ '}
        {formatPercent(pct)}
      </Text>
    </View>
  )
}

/** Game layer: trophy-yellow streak chip, with any streak freezes held. */
export function StreakChip({
  days,
  compact,
  freezes,
}: {
  days: number
  compact?: boolean
  /** Defaults to the signed-in player's freezes. */
  freezes?: number
}) {
  const { c } = useTheme()
  const game = useOptionalGame()
  const held = freezes ?? game?.data?.freezes ?? 0
  return (
    <View
      accessibilityLabel={
        held > 0
          ? `${days}-day streak, ${held} ${held === 1 ? 'freeze' : 'freezes'}`
          : `${days}-day streak`
      }
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 5,
        height: 32,
        paddingHorizontal: 12,
        borderRadius: radius.pill,
        backgroundColor: c.trophy,
      }}
    >
      <Icon name="flame" size={14} color={c.onTrophy} strokeWidth={2.6} />
      <Text variant="caption" weight="700" color={c.onTrophy}>
        {compact ? days : `${days}-day streak`}
      </Text>
      {held > 0 ? (
        <>
          <Icon
            name="snowflake"
            size={12}
            color={c.onTrophy}
            strokeWidth={2.4}
          />
          <Text variant="caption" weight="700" color={c.onTrophy}>
            {held}
          </Text>
        </>
      ) : null}
    </View>
  )
}

/** Game layer: weekly challenge with a trophy-yellow progress bar. */
export function ChallengeCard({
  title,
  detail,
  progress,
}: {
  title: string
  detail: string
  progress: number
}) {
  const { c, mode } = useTheme()
  const bg = mode === 'light' ? '#0C0E14' : c.surface
  return (
    <View
      style={{
        borderRadius: radius.card,
        backgroundColor: bg,
        padding: 16,
        gap: 12,
      }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <View
          style={{
            width: 40,
            height: 40,
            borderRadius: 12,
            backgroundColor: c.trophy,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Icon name="trophy" size={22} color={c.onTrophy} strokeWidth={2.2} />
        </View>
        <View style={{ flex: 1 }}>
          <Text variant="label" weight="700" color="#FFFFFF">
            {title}
          </Text>
          <Text variant="caption" color="#B4B9C6">
            {detail}
          </Text>
        </View>
        <Text variant="mono" color={c.trophy}>
          {Math.round(progress * 100)}%
        </Text>
      </View>
      <View
        style={{ height: 6, borderRadius: 999, backgroundColor: '#262A35' }}
      >
        <View
          style={{
            width: `${Math.round(progress * 100)}%`,
            height: 6,
            borderRadius: 999,
            backgroundColor: c.trophy,
          }}
        />
      </View>
    </View>
  )
}

export function IconButton({
  icon,
  label,
  onPress,
}: {
  icon: Parameters<typeof Icon>[0]['name']
  label: string
  onPress?: () => void
}) {
  const { c } = useTheme()
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={{
        width: 44,
        height: 44,
        borderRadius: 999,
        backgroundColor: c.surface,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Icon name={icon} size={20} color={c.text} />
    </Pressable>
  )
}

/** Initial-letter avatar (no photos yet). */
export function Avatar({
  name,
  avatarKey = 'initials',
  size = 40,
  ring,
  userId,
}: {
  name: string
  avatarKey?: AvatarKey
  size?: number
  /** Trophy ring for first place. */
  ring?: boolean
  /** Whose avatar: draws the frame and flair they bought in the Shop. */
  userId?: string
}) {
  const { c } = useTheme()
  const worn = useWorn(userId)
  const frame = ring ? c.trophy : frameColor(worn.frame, worn, c.bg, c.text3)
  const flair = flairBadge(worn.flair, worn.ticker)
  const badge = Math.max(16, Math.round(size * 0.42))
  return (
    <View style={{ width: size, height: size }}>
      <View
        style={{
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: c.surface2,
          borderWidth: frame ? Math.max(2, Math.round(size / 16)) : 0,
          borderColor: frame ?? undefined,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Text
          variant="label"
          weight="800"
          color={c.text2}
          style={{ fontSize: size * 0.4, lineHeight: size * 0.5 }}
        >
          {AVATARS[knownAvatar(avatarKey)] ||
            (name || '?').slice(0, 1).toUpperCase()}
        </Text>
      </View>
      {flair ? (
        <View
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          style={{
            position: 'absolute',
            right: -badge * 0.2,
            bottom: -badge * 0.15,
            minWidth: badge,
            height: badge,
            paddingHorizontal: 'ticker' in flair ? 4 : 0,
            borderRadius: badge / 2,
            backgroundColor: 'ticker' in flair ? (worn.color ?? c.ink) : c.bg,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Text
            weight="800"
            color="#FFFFFF"
            style={{ fontSize: badge * 0.55, lineHeight: badge * 0.75 }}
          >
            {'ticker' in flair ? flair.ticker : flair.emoji}
          </Text>
        </View>
      ) : null}
    </View>
  )
}

/** Stack screen top bar: ‹ Back, optional title, optional right element. */
export function BackHeader({
  title,
  right,
}: {
  title?: string
  right?: ReactNode
}) {
  const { c } = useTheme()
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 12,
      }}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Back"
        onPress={() =>
          router.canGoBack() ? router.back() : router.replace('/')
        }
        hitSlop={8}
        style={{ minHeight: 44, minWidth: 44, justifyContent: 'center' }}
      >
        <Text variant="label" weight="600" color={c.text2}>
          ‹ Back
        </Text>
      </Pressable>
      {title ? (
        <Text
          variant="label"
          weight="700"
          numberOfLines={1}
          style={{ flex: 1, textAlign: 'center' }}
        >
          {title}
        </Text>
      ) : null}
      <View style={{ minWidth: 44, alignItems: 'flex-end' }}>{right}</View>
    </View>
  )
}
