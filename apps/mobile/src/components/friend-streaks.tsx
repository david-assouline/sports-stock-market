import { radius } from '@sporty/brand'
import { router } from 'expo-router'
import { useState } from 'react'
import { Alert, Pressable, View } from 'react-native'

import { Button } from '@/components/form'
import { Icon } from '@/components/icon'
import { Text } from '@/components/text'
import { Avatar } from '@/components/ui'
import type { AvatarKey } from '@/lib/account'
import { useAuth } from '@/lib/auth'
import { useQuery, unwrap } from '@/lib/queries'
import { friendStreakLabel } from '@/lib/quests'
import { errorMessage, supabase } from '@/lib/supabase'
import { useTheme } from '@/theme/theme'

interface FriendStreak {
  userId: string
  username: string
  avatarKey: AvatarKey
  streak: number
  withMe: boolean
}
interface FriendStreaksData {
  streaks: FriendStreak[]
  canStart: boolean
  slotsLeft: number
}

function useFriendStreaks(userId: string | undefined) {
  const { session } = useAuth()
  return useQuery(
    `friend-streaks:${userId}`,
    async () =>
      (await unwrap(
        supabase.rpc('get_friend_streaks', { p_user: userId ?? '' })
      )) as FriendStreaksData,
    !!session && !!userId
  )
}

/**
 * Friend streaks on a profile: both open the app each day to keep one.
 * On someone else's profile it also starts or stops yours with them.
 */
export function FriendStreaks({
  userId,
  username,
  isMe,
}: {
  userId: string | undefined
  username?: string
  isMe: boolean
}) {
  const { c } = useTheme()
  const query = useFriendStreaks(userId)
  const [busy, setBusy] = useState(false)
  const data = query.data
  if (!data || !userId) return null
  const mine = data.streaks.find((s) => s.withMe)
  const shown = isMe ? data.streaks : data.streaks.filter((s) => !s.withMe)

  const change = async (start: boolean) => {
    setBusy(true)
    try {
      await unwrap(
        supabase.rpc(start ? 'start_friend_streak' : 'end_friend_streak', {
          p_friend: userId,
        })
      )
      await query.refresh()
    } catch (e) {
      Alert.alert('Couldn’t update the streak', errorMessage(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <View style={{ gap: 10 }}>
      {!isMe && mine ? (
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: 10,
            padding: 14,
            borderRadius: radius.card,
            backgroundColor: c.surface,
          }}
        >
          <Icon name="flame" size={20} color={c.trophy} strokeWidth={2.4} />
          <Text variant="label" weight="700" style={{ flex: 1 }}>
            {mine.streak > 0
              ? `${mine.streak}-day streak together`
              : 'Your friend streak starts today'}
          </Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Stop your friend streak with ${username ?? 'them'}`}
            disabled={busy}
            hitSlop={8}
            onPress={() =>
              Alert.alert('Stop this friend streak?', undefined, [
                { text: 'Cancel', style: 'cancel' },
                {
                  text: 'Stop',
                  style: 'destructive',
                  onPress: () => void change(false),
                },
              ])
            }
          >
            <Text variant="caption" color={c.text3}>
              Stop
            </Text>
          </Pressable>
        </View>
      ) : null}
      {!isMe && !mine && data.canStart ? (
        <Button
          label="Start a friend streak"
          variant="secondary"
          busy={busy}
          accessibilityHint="You both open the app each day to keep it"
          onPress={() => void change(true)}
        />
      ) : null}
      {shown.length > 0 ? (
        <View style={{ gap: 6 }}>
          <Text variant="overline" color={c.text3}>
            Friend streaks
          </Text>
          {shown.map((s) => (
            <Pressable
              key={s.userId}
              accessibilityRole="button"
              accessibilityLabel={`${s.username}, ${friendStreakLabel(s.streak)}`}
              onPress={() => router.push(`/players/${s.userId}`)}
              style={({ pressed }) => ({
                flexDirection: 'row',
                alignItems: 'center',
                gap: 10,
                minHeight: 44,
                opacity: pressed ? 0.6 : 1,
              })}
            >
              <Avatar
                name={s.username}
                avatarKey={s.avatarKey}
                userId={s.userId}
                size={30}
              />
              <Text variant="label" style={{ flex: 1 }} numberOfLines={1}>
                {s.username}
              </Text>
              <Icon
                name="flame"
                size={15}
                color={s.streak > 0 ? c.trophy : c.text3}
                strokeWidth={2.4}
              />
              <Text
                variant="label"
                weight="700"
                color={s.streak > 0 ? c.text : c.text3}
              >
                {s.streak}
              </Text>
            </Pressable>
          ))}
        </View>
      ) : null}
    </View>
  )
}
