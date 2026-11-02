import { coinsLabel, radius } from '@sporty/brand'
import { useState } from 'react'
import { Pressable, View } from 'react-native'

import { Coins } from '@/components/coin'
import { Button } from '@/components/form'
import { Icon } from '@/components/icon'
import { Text } from '@/components/text'
import { FilterChips } from '@/components/ui'
import { flairBadge, frameColor } from '@/lib/cosmetic-look'
import type { CosmeticKind, Shop, ShopItem } from '@/lib/cosmetics'
import { useTheme } from '@/theme/theme'

const FILTERS = ['All', 'Frames', 'Flair', 'Effects', 'Themes'] as const
const KIND: Record<(typeof FILTERS)[number], CosmeticKind | null> = {
  All: null,
  Frames: 'frame',
  Flair: 'flair',
  Effects: 'effect',
  Themes: 'theme',
}

export interface ShopActions {
  /** Asks to confirm, then buys; resolves once the Shop has refreshed. */
  buy: (key: string, name: string, price: number) => void
  equip: (item: ShopItem, on: boolean) => void
  busyKey: string | null
}

/** The Shop: balance, the Season Pass, then every item by kind. */
export function ShopView({
  shop,
  actions,
  team,
}: {
  shop: Shop
  actions: ShopActions
  /** Favorite team, for the team-color frame and the ticker tag previews. */
  team: { color: string; secondary: string | null; ticker: string } | null
}) {
  const { c, mode } = useTheme()
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>('All')
  const kind = KIND[filter]
  const forSale = shop.items.filter(
    (i) => i.price !== null && (!kind || i.kind === kind)
  )
  const passItems = shop.items.filter((i) => i.passChallenges !== null)

  return (
    <>
      <View
        style={{
          borderRadius: radius.card,
          backgroundColor: mode === 'light' ? '#0C0E14' : c.surface,
          padding: 18,
          gap: 6,
        }}
      >
        <Text variant="caption" color="#B4B9C6">
          Available to spend
        </Text>
        <Coins
          value={shop.balance}
          variant="title"
          color="#FFFFFF"
          coinColor="#FFFFFF"
          decimals={2}
        />
        <Text variant="caption" color="#B4B9C6">
          Cosmetics are paid in Sporty Coins, so a purchase lowers your
          portfolio and your rank.
        </Text>
      </View>

      {shop.pass ? (
        <PassCard
          pass={shop.pass}
          items={passItems}
          actions={actions}
          team={team}
        />
      ) : null}

      <FilterChips options={FILTERS} value={filter} onChange={setFilter} />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
        {forSale.map((item) => (
          <ItemCard key={item.key} item={item} actions={actions} team={team} />
        ))}
      </View>
      <Text variant="caption" color={c.text3} align="center">
        Cosmetic only. Nothing here changes prices or payouts.
      </Text>
    </>
  )
}

function PassCard({
  pass,
  items,
  actions,
  team,
}: {
  pass: NonNullable<Shop['pass']>
  items: ShopItem[]
  actions: ShopActions
  team: { color: string; secondary: string | null; ticker: string } | null
}) {
  const { c } = useTheme()
  const goal = Math.max(1, ...items.map((i) => i.passChallenges ?? 0))
  const ends = new Date(`${pass.endsOn}T12:00:00Z`).toLocaleDateString(
    'en-US',
    { month: 'short', day: 'numeric', timeZone: 'UTC' }
  )
  return (
    <View
      style={{
        borderRadius: radius.card,
        backgroundColor: c.trophySoft,
        padding: 16,
        gap: 12,
      }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8 }}>
        <Text variant="headline" style={{ flex: 1 }}>
          {pass.name}
        </Text>
        <Text variant="caption" color={c.text2}>
          Until {ends}
        </Text>
      </View>
      <Text variant="caption" color={c.text2}>
        Unlocks an item at each number of weekly challenges below. You’ve done{' '}
        {pass.progress}.
      </Text>
      <View
        accessible
        accessibilityLabel={`${Math.min(pass.progress, goal)} of ${goal} challenges`}
        style={{ height: 8, borderRadius: 999, backgroundColor: c.bg }}
      >
        <View
          style={{
            width: `${Math.max(3, Math.min(1, pass.progress / goal) * 100)}%`,
            height: 8,
            borderRadius: 999,
            backgroundColor: c.trophy,
          }}
        />
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        {items.map((i) => (
          <View key={i.key} style={{ alignItems: 'center', gap: 4, flex: 1 }}>
            <Preview item={i} team={team} size={44} dim={!i.owned} />
            <Text variant="caption" color={c.text2} align="center">
              {i.owned ? i.name : String(i.passChallenges)}
            </Text>
          </View>
        ))}
      </View>
      {pass.owned ? (
        <Text variant="caption" weight="700" align="center">
          You have the pass. Unlocked items are below in your list.
        </Text>
      ) : (
        <>
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 4,
            }}
          >
            <Coins value={pass.price} variant="label" weight="700" />
            <Text variant="label" color={c.text2}>
              for the whole season
            </Text>
          </View>
          <Button
            label={`Get the ${pass.name}`}
            busy={actions.busyKey === pass.key}
            onPress={() => actions.buy(pass.key, pass.name, pass.price)}
          />
        </>
      )}
      {pass.owned
        ? items
            .filter((i) => i.owned)
            .map((i) => <EquipRow key={i.key} item={i} actions={actions} />)
        : null}
    </View>
  )
}

function EquipRow({ item, actions }: { item: ShopItem; actions: ShopActions }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
      <Text variant="label" style={{ flex: 1 }}>
        {item.name}
      </Text>
      <Button
        label={item.equipped ? 'Take off' : 'Wear'}
        variant="secondary"
        busy={actions.busyKey === item.key}
        onPress={() => actions.equip(item, !item.equipped)}
      />
    </View>
  )
}

function ItemCard({
  item,
  actions,
  team,
}: {
  item: ShopItem
  actions: ShopActions
  team: { color: string; secondary: string | null; ticker: string } | null
}) {
  const { c } = useTheme()
  const busy = actions.busyKey === item.key
  const onPress = () =>
    item.owned
      ? actions.equip(item, !item.equipped)
      : item.price !== null
        ? actions.buy(item.key, item.name, item.price)
        : undefined
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${item.name}. ${item.detail}. ${
        item.owned
          ? item.equipped
            ? 'Wearing. Double tap to take off'
            : 'Owned. Double tap to wear'
          : `${coinsLabel(item.price ?? 0)}. Double tap to buy`
      }`}
      accessibilityState={{ busy, selected: item.equipped }}
      disabled={busy}
      onPress={onPress}
      style={({ pressed }) => ({
        width: '47.5%',
        borderRadius: radius.card,
        backgroundColor: c.surface,
        padding: 12,
        gap: 8,
        opacity: pressed || busy ? 0.7 : 1,
        borderWidth: 2,
        borderColor: item.equipped ? c.ink : 'transparent',
      })}
    >
      <View
        style={{
          height: 92,
          borderRadius: 14,
          backgroundColor: c.surface2,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Preview item={item} team={team} size={56} />
      </View>
      <Text variant="label" weight="700" numberOfLines={1}>
        {item.name}
      </Text>
      <Text variant="caption" color={c.text3} numberOfLines={2}>
        {item.detail}
      </Text>
      {item.owned ? (
        <Text variant="caption" weight="700">
          {item.equipped ? 'Wearing' : 'Owned · tap to wear'}
        </Text>
      ) : (
        <Coins value={item.price ?? 0} variant="label" weight="700" />
      )}
    </Pressable>
  )
}

/** A stand-in avatar wearing the item, or an icon for effects and themes. */
function Preview({
  item,
  team,
  size,
  dim = false,
}: {
  item: ShopItem
  team: { color: string; secondary: string | null; ticker: string } | null
  size: number
  dim?: boolean
}) {
  const { c } = useTheme()
  if (item.kind === 'effect' || item.kind === 'theme')
    return (
      <View
        style={{
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: item.kind === 'theme' ? '#000000' : c.bg,
          alignItems: 'center',
          justifyContent: 'center',
          opacity: dim ? 0.4 : 1,
        }}
      >
        <Icon
          name={item.kind === 'theme' ? 'moon' : 'flame'}
          size={size * 0.45}
          color={item.kind === 'theme' ? '#F4F5F8' : c.text2}
        />
      </View>
    )
  const ring =
    item.kind === 'frame'
      ? frameColor(item.key, team, c.surface2, c.text3)
      : null
  const flair =
    item.kind === 'flair' ? flairBadge(item.key, team?.ticker ?? 'TEAM') : null
  const badge = Math.round(size * 0.42)
  return (
    <View style={{ width: size, height: size, opacity: dim ? 0.4 : 1 }}>
      <View
        style={{
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: c.bg,
          borderWidth: ring ? Math.max(2, Math.round(size / 16)) : 0,
          borderColor: ring ?? undefined,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Icon name="profile" size={size * 0.45} color={c.text3} />
      </View>
      {flair ? (
        <View
          style={{
            position: 'absolute',
            right: -badge * 0.2,
            bottom: -badge * 0.15,
            minWidth: badge,
            height: badge,
            paddingHorizontal: 'ticker' in flair ? 4 : 0,
            borderRadius: badge / 2,
            backgroundColor:
              'ticker' in flair ? (team?.color ?? c.ink) : c.surface,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Text
            weight="800"
            color="#FFFFFF"
            style={{ fontSize: badge * 0.55, lineHeight: badge * 0.75 }}
          >
            {'ticker' in flair ? flair.ticker : flair.emoji}
          </Text>
        </View>
      ) : null}
    </View>
  )
}
