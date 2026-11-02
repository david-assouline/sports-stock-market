import type { AvatarKey } from '@/lib/account'
import { radius } from '@sporty/brand'
import { Link } from 'expo-router'
import type { ReactNode } from 'react'
import { Pressable, View } from 'react-native'

import { Text } from '@/components/text'
import { Avatar } from '@/components/ui'
import { useFollowToggle } from '@/lib/social'
import { useTheme } from '@/theme/theme'

/** Follow / Following pill with optimistic state and haptics. */
export function FollowButton({
  userId,
  username,
  following,
  wide,
}: {
  userId: string
  username: string
  following: boolean
  /** Full-width primary button (player profile). */
  wide?: boolean
}) {
  const f = useFollowToggle(userId, following)
  return (
    <FollowPill
      following={f.following}
      onPress={f.toggle}
      username={username}
      wide={wide}
      busy={f.busy}
    />
  )
}

/** Presentational pill, for screens that own the toggle state themselves. */
export function FollowPill({
  following,
  onPress,
  username,
  wide,
  busy,
}: {
  following: boolean
  onPress: () => void
  username: string
  wide?: boolean
  busy?: boolean
}) {
  const { c } = useTheme()
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={
        following ? `Unfollow ${username}` : `Follow ${username}`
      }
      accessibilityState={{ selected: following, busy, disabled: busy }}
      disabled={busy}
      onPress={onPress}
      hitSlop={wide ? 0 : 4}
      style={{
        minHeight: wide ? 48 : 36,
        minWidth: 96,
        paddingHorizontal: 16,
        borderRadius: wide ? radius.button : radius.pill,
        backgroundColor: following ? c.surface : c.ink,
        alignItems: 'center',
        justifyContent: 'center',
        alignSelf: wide ? 'stretch' : 'center',
      }}
    >
      <Text variant="label" weight="700" color={following ? c.text : c.onInk}>
        {following ? 'Following' : 'Follow'}
      </Text>
    </Pressable>
  )
}

/** Player list row: avatar, name, optional detail and trailing slot. Opens the profile. */
export function PlayerRow({
  avatarKey,
  userId,
  username,
  detail,
  trailing,
  highlight,
}: {
  userId: string
  username: string
  avatarKey?: AvatarKey
  detail?: string
  trailing?: ReactNode
  highlight?: boolean
}) {
  const { c } = useTheme()
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        paddingVertical: 8,
        paddingHorizontal: highlight ? 10 : 0,
        marginHorizontal: highlight ? -10 : 0,
        borderRadius: 14,
        backgroundColor: highlight ? c.surface : 'transparent',
      }}
    >
      <Link
        href={{ pathname: '/players/[id]', params: { id: userId } }}
        asChild
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${username}, open profile`}
          style={{
            flex: 1,
            flexDirection: 'row',
            alignItems: 'center',
            gap: 12,
            minHeight: 44,
          }}
        >
          <Avatar
            name={username}
            avatarKey={avatarKey}
            userId={userId}
            size={40}
          />
          <View style={{ flex: 1 }}>
            <Text variant="label" weight="600" numberOfLines={1}>
              {username}
            </Text>
            {detail ? (
              <Text variant="caption" color={c.text3} numberOfLines={1}>
                {detail}
              </Text>
            ) : null}
          </View>
        </Pressable>
      </Link>
      {trailing}
    </View>
  )
}
