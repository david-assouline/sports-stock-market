import { radius } from '@sporty/brand'
import { router } from 'expo-router'
import { Pressable, View } from 'react-native'

import { Icon } from '@/components/icon'
import { Text } from '@/components/text'
import { INVITE_GIFT_SHARES } from '@/lib/social'
import { useTheme } from '@/theme/theme'

/** Invite prompt: the 25-share gift both players get (the friend's at sign-up, the inviter's on the friend's first trade). */
export function InviteCard() {
  const { c } = useTheme()
  return (
    <Pressable
      testID="invite-card"
      accessibilityRole="button"
      accessibilityLabel={`Invite friends. You each get ${INVITE_GIFT_SHARES} free shares of a random team.`}
      onPress={() => router.push('/players/invite')}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: 14,
        padding: 16,
        borderRadius: radius.card,
        backgroundColor: c.ink,
        opacity: pressed ? 0.85 : 1,
      })}
    >
      <View
        style={{
          width: 56,
          height: 56,
          borderRadius: 18,
          backgroundColor: c.trophy,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Icon name="gift" size={28} color={c.onTrophy} strokeWidth={2.2} />
        <View
          style={{
            position: 'absolute',
            bottom: -7,
            right: -9,
            paddingHorizontal: 6,
            paddingVertical: 1,
            borderRadius: radius.pill,
            backgroundColor: c.onInk,
            borderWidth: 2,
            borderColor: c.ink,
          }}
        >
          <Text variant="mono" weight="800" color={c.ink}>
            {`×${INVITE_GIFT_SHARES}`}
          </Text>
        </View>
      </View>
      <View style={{ flex: 1, gap: 3 }}>
        <Text variant="overline" color={c.trophy}>
          Invite friends
        </Text>
        <Text variant="headline" weight="800" color={c.onInk}>
          {`${INVITE_GIFT_SHARES} free shares each`}
        </Text>
        <Text variant="caption" color={c.onInk} style={{ opacity: 0.75 }}>
          Your friend’s arrive when they join, yours after their first trade.
        </Text>
      </View>
      <Icon name="chevron-right" size={20} color={c.onInk} />
    </Pressable>
  )
}
