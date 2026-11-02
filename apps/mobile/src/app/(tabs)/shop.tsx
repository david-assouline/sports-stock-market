import { formatCoinsText } from '@sporty/brand'
import { useState } from 'react'
import { Alert } from 'react-native'

import { ShopView } from '@/components/shop-view'
import { Text } from '@/components/text'
import { Screen, StateNote } from '@/components/ui'
import { trackEvent } from '@/lib/analytics'
import { useAuth } from '@/lib/auth'
import {
  buyCosmetic,
  equipCosmetic,
  refreshWorn,
  useShop,
  type ShopItem,
} from '@/lib/cosmetics'
import { useFavoriteTeam } from '@/lib/favorite-team'
import { usePortfolio } from '@/lib/queries'
import { useTheme } from '@/theme/theme'

/** Cosmetics for Sporty Coins, and the season's pass. */
export default function ShopScreen() {
  const { session } = useAuth()
  const { setVariant } = useTheme()
  const shop = useShop(!!session)
  const portfolio = usePortfolio()
  const team = useFavoriteTeam()
  const [busyKey, setBusyKey] = useState<string | null>(null)

  const run = (key: string, work: () => Promise<unknown>) => {
    setBusyKey(key)
    work()
      .then(() => Promise.all([shop.refresh(), portfolio.refresh()]))
      .catch((e: unknown) =>
        Alert.alert(
          'That did not work',
          e instanceof Error ? e.message : 'Try again.'
        )
      )
      .finally(() => setBusyKey(null))
  }

  const buy = (key: string, name: string, price: number) =>
    Alert.alert(
      `Buy ${name}?`,
      `It spends ${formatCoinsText(price)} from your balance, which lowers your portfolio.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Buy',
          onPress: () =>
            run(key, async () => {
              await buyCosmetic(key)
              void trackEvent({ name: 'shop_purchase', item: key })
            }),
        },
      ]
    )

  const equip = (item: ShopItem, on: boolean) =>
    run(item.key, async () => {
      await equipCosmetic(item.kind, on ? item.key : null)
      if (item.kind === 'theme')
        setVariant(
          on && item.key === 'theme-midnight' ? 'midnight' : 'standard'
        )
      if (session) refreshWorn(session.user.id)
      void trackEvent({ name: 'cosmetic_worn', kind: item.kind, on })
    })

  return (
    <Screen refreshing={shop.refreshing} onRefresh={shop.refresh}>
      <Text variant="title" weight="800">
        Shop
      </Text>
      <StateNote
        loading={shop.loading}
        error={shop.error}
        onRetry={() => void shop.refresh()}
        retrying={shop.refreshing}
        stale={shop.data !== undefined}
      />
      {shop.data ? (
        <ShopView
          shop={shop.data}
          actions={{ buy, equip, busyKey }}
          team={
            team
              ? {
                  color: team.color,
                  secondary: team.secondaryColor ?? null,
                  ticker: team.ticker,
                }
              : null
          }
        />
      ) : null}
    </Screen>
  )
}
