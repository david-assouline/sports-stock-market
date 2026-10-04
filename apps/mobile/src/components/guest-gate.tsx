import { formatCoins, radius, STARTING_BALANCE } from '@sporty/brand'
import type { Href } from 'expo-router'
import { Pressable, View } from 'react-native'

import { Icon, type IconName } from '@/components/icon'
import { Text } from '@/components/text'
import { Screen } from '@/components/ui'
import { useRequireAccount } from '@/lib/return-to'
import { useTheme } from '@/theme/theme'

/** Stands in for an account-only tab while a guest browses the market. */
export function GuestGate({
  title,
  icon,
  detail,
  returnTo,
}: {
  title: string
  icon: IconName
  detail: string
  returnTo: Href
}) {
  const { c } = useTheme()
  const requireAccount = useRequireAccount()

  return (
    <Screen>
      <Text variant="title" weight="800">
        {title}
      </Text>
      <View
        style={{
          borderRadius: radius.card,
          backgroundColor: c.surface,
          padding: 28,
          gap: 14,
          alignItems: 'center',
        }}
      >
        <Icon name={icon} size={40} color={c.text3} />
        <Text variant="body" color={c.text2} align="center">
          {detail}
        </Text>
        <Text variant="caption" color={c.text3} align="center">
          New players start with {formatCoins(STARTING_BALANCE)} Sporty Coins of
          play money.
        </Text>
        <Pressable
          accessibilityRole="button"
          onPress={() => requireAccount(returnTo)}
          style={{
            alignSelf: 'stretch',
            minHeight: 52,
            borderRadius: radius.button,
            backgroundColor: c.ink,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Text variant="label" weight="700" color={c.onInk}>
            Create account
          </Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          onPress={() => requireAccount(returnTo, 'sign-in')}
          hitSlop={8}
          style={{ minHeight: 44, justifyContent: 'center' }}
        >
          <Text variant="label" weight="600" color={c.text2}>
            I already have an account
          </Text>
        </Pressable>
      </View>
    </Screen>
  )
}
