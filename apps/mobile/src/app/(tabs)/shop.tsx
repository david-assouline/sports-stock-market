import { formatCoins, radius } from '@sporty/brand'
import { useState } from 'react'
import { Pressable, View } from 'react-native'

import { Coins } from '@/components/coin'
import { Icon, type IconName } from '@/components/icon'
import { Text } from '@/components/text'
import { FilterChips, Screen } from '@/components/ui'
import { prizes, type PrizeCategory } from '@/data/mock'
import { useProfile } from '@/lib/queries'
import { useTheme } from '@/theme/theme'

const FILTERS = ['All', 'Frames', 'Flair', 'Effects', 'Themes'] as const
const ICONS: Record<PrizeCategory, IconName> = {
  Frames: 'badge',
  Flair: 'profile',
  Effects: 'flame',
  Themes: 'sun',
}

export default function ShopScreen() {
  const { c, mode } = useTheme()
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>('All')
  const list = prizes.filter((p) => filter === 'All' || p.category === filter)
  const profile = useProfile()
  const balance = profile.data?.balance ?? 0

  return (
    <Screen refreshing={profile.refreshing} onRefresh={profile.refresh}>
      <Text variant="title" weight="800">
        Shop
      </Text>

      <View
        style={{
          borderRadius: radius.card,
          backgroundColor: mode === 'light' ? '#0C0E14' : c.surface,
          padding: 18,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <View style={{ gap: 2 }}>
          <Text variant="caption" color="#B4B9C6">
            Available to spend
          </Text>
          <Coins
            value={balance}
            variant="title"
            color="#FFFFFF"
            coinColor="#FFFFFF"
          />
        </View>
        <Text
          variant="caption"
          color="#B4B9C6"
          align="right"
          style={{ maxWidth: 140 }}
        >
          Earn more from title payouts and challenges
        </Text>
      </View>

      <FilterChips options={FILTERS} value={filter} onChange={setFilter} />

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
        {list.map((p) => {
          const affordable = balance >= p.price
          const progress = Math.min(1, balance / p.price)
          return (
            <Pressable
              key={p.id}
              accessibilityRole="button"
              accessibilityLabel={`${p.name}, ${formatCoins(p.price)} Sporty Coins`}
              style={{
                width: '47.5%',
                borderRadius: radius.card,
                backgroundColor: c.surface,
                padding: 12,
                gap: 8,
              }}
            >
              <View
                style={{
                  height: 100,
                  borderRadius: 14,
                  backgroundColor: c.surface2,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Icon
                  name={ICONS[p.category]}
                  size={34}
                  color={c.text3}
                  strokeWidth={1.8}
                />
              </View>
              <Text variant="label" weight="700">
                {p.name}
              </Text>
              <Coins value={p.price} variant="label" weight="700" />
              {affordable ? (
                <View
                  style={{
                    alignSelf: 'flex-start',
                    paddingHorizontal: 7,
                    paddingVertical: 3,
                    borderRadius: radius.chip,
                    backgroundColor: c.gainSoft,
                  }}
                >
                  <Text variant="mono" color={c.gain}>
                    You can unlock
                  </Text>
                </View>
              ) : (
                <View
                  style={{
                    height: 6,
                    borderRadius: 999,
                    backgroundColor: c.surface2,
                  }}
                >
                  <View
                    style={{
                      width: `${Math.max(4, progress * 100)}%`,
                      height: 6,
                      borderRadius: 999,
                      backgroundColor: c.ink,
                    }}
                  />
                </View>
              )}
            </Pressable>
          )
        })}
      </View>

      <Text variant="caption" color={c.text3} align="center">
        Cosmetic, in-app items only. Names and prices are placeholders.
      </Text>
    </Screen>
  )
}
