import { radius } from '@sporty/brand'
import { View } from 'react-native'

import { Coin } from '@/components/coin'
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
          borderRadius: radius.card,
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
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Coin size={11} color={c.text3} />
          <Text variant="caption" color={c.text3}>
            Keep earning. The Shop opens in a future update.
          </Text>
        </View>
      </View>
    </Screen>
  )
}
