import { radius } from '@sporty/brand'
import { View } from 'react-native'

import { Icon } from '@/components/icon'
import { Text } from '@/components/text'
import { lockLabel } from '@/lib/lock-countdown'
import { useNow } from '@/lib/use-now'
import { useTheme } from '@/theme/theme'

/**
 * "Locks in 42m" before a team's game, "Locked" while trading is paused.
 * Neutral on purpose: a lock is neither a gain nor a loss.
 */
export function LockChip({
  locksAt,
  isLocked,
}: {
  locksAt: number | null
  isLocked: boolean
}) {
  const { c } = useTheme()
  const now = useNow(30_000)
  const label = lockLabel(locksAt, isLocked, now)
  if (!label) return null
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 3,
        alignSelf: 'flex-start',
        paddingHorizontal: 6,
        paddingVertical: 2,
        borderRadius: radius.chip,
        backgroundColor: c.surface,
      }}
    >
      <Icon name="lock" size={10} color={c.text2} strokeWidth={2.5} />
      <Text variant="caption" color={c.text2}>
        {label}
      </Text>
    </View>
  )
}

/** Trade sheet note: why a team can't be traded, or when it stops. */
export function TradeLockNote({
  locksAt,
  isLocked,
  lockReason,
}: {
  locksAt: number | null
  isLocked: boolean
  lockReason: string | null
}) {
  const { c } = useTheme()
  const now = useNow(30_000)
  const label = lockLabel(locksAt, isLocked, now)
  if (!label) return null
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
      <Icon name="lock" size={14} color={c.text2} />
      <Text variant="caption" color={c.text2} style={{ flex: 1 }}>
        {isLocked
          ? `Trading is paused. ${lockReason ?? 'Game in progress or about to start.'}`
          : `${label}. Trading pauses until the game's over.`}
      </Text>
    </View>
  )
}
