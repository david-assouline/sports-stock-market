import { formatPercent, radius } from '@sporty/brand'
import { Link } from 'expo-router'
import { Pressable, View } from 'react-native'

import { Text } from '@/components/text'
import { Avatar } from '@/components/ui'
import type { GroupMember } from '@/lib/group-rank'
import { useTheme } from '@/theme/theme'

/** One member in a group's standings; the owner can remove others. */
export function GroupMemberRow({
  member: m,
  rank,
  gain,
  onRemove,
}: {
  member: GroupMember
  rank: number
  gain: number
  onRemove?: () => void
}) {
  const { c } = useTheme()
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
      <Link
        href={{
          pathname: '/players/[id]',
          params: { id: m.userId },
        }}
        asChild
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Rank ${rank}, ${m.username}${m.isMe ? ', you' : ''}, ${formatPercent(gain)}`}
          style={{
            flex: 1,
            flexDirection: 'row',
            alignItems: 'center',
            gap: 12,
            minHeight: 52,
            paddingVertical: 8,
            paddingHorizontal: 10,
            marginHorizontal: -10,
            borderRadius: radius.button,
            backgroundColor: m.isMe ? c.surface : 'transparent',
          }}
        >
          <Text variant="mono" color={c.text3} style={{ width: 28 }}>
            {rank}
          </Text>
          <Avatar
            name={m.username}
            userId={m.userId}
            size={32}
            ring={rank === 1}
          />
          <View style={{ flex: 1 }}>
            <Text
              variant="label"
              weight={m.isMe ? '700' : '600'}
              numberOfLines={1}
            >
              {m.isMe ? `${m.username} (you)` : m.username}
            </Text>
            {m.isOwner ? (
              <Text variant="caption" color={c.text3}>
                Owner
              </Text>
            ) : null}
          </View>
          <Text
            variant="mono"
            color={gain > 0 ? c.gain : gain < 0 ? c.loss : c.text3}
            style={{ minWidth: 72, textAlign: 'right' }}
          >
            {formatPercent(gain)}
          </Text>
        </Pressable>
      </Link>
      {onRemove ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Remove ${m.username}`}
          onPress={onRemove}
          style={{ minHeight: 44, justifyContent: 'center' }}
        >
          <Text variant="caption" weight="700" color={c.loss}>
            Remove
          </Text>
        </Pressable>
      ) : null}
    </View>
  )
}
