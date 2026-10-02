import { View } from 'react-native'

import { Icon } from '@/components/icon'
import { Text } from '@/components/text'
import { Screen } from '@/components/ui'
import { useTheme } from '@/theme/theme'

export default function ShopScreen() {
  const { c } = useTheme()

  return (
    <Screen>
      <Text variant="title" weight="800">
        Shop
      </Text>
      <View
        style={{
          borderRadius: 24,
          backgroundColor: c.surface,
          padding: 28,
          gap: 14,
          alignItems: 'center',
        }}
      >
        <Icon name="shop" size={40} color={c.text3} />
        <Text variant="title" weight="800" align="center">
          Coming soon
        </Text>
        <Text variant="body" color={c.text2} align="center">
          Personalize your profile with cosmetic items using Sporty Coins.
        </Text>
        <Text variant="caption" color={c.text3} align="center">
          Keep earning SC. The Shop will open in a future update.
        </Text>
      </View>
    </Screen>
  )
}
