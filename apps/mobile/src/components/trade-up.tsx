import { radius, RARITIES, type RarityKey } from '@sporty/brand'
import * as Haptics from 'expo-haptics'
import { useEffect, useState } from 'react'
import { ActivityIndicator, Alert, Pressable, View } from 'react-native'

import { Icon } from '@/components/icon'
import { Text } from '@/components/text'
import { useGame } from '@/lib/game'
import { tradeUpOdds } from '@/lib/gift-odds'
import { unwrap, useQuery } from '@/lib/queries'
import { supabase } from '@/lib/supabase'
import { useTheme } from '@/theme/theme'

interface TradeUpOption {
  tier: RarityKey
  next: RarityKey
  /** Gifted shares of this tier the player still holds and can trade in. */
  available: number
  /** Teams in the next tier's draw. */
  pool: number
}

const NEEDED = 5

function rarity(key: RarityKey) {
  return RARITIES.find((r) => r.key === key) ?? RARITIES[RARITIES.length - 1]!
}

/**
 * Trade five gifted shares of one tier for one gift from the next tier up.
 * The server picks the five (cheapest first), checks they came from opened
 * gifts and grants the new gift; the app only reveals it.
 */
export function TradeUp() {
  const { c } = useTheme()
  const game = useGame()
  const options = useQuery('trade-up-options', async () =>
    ((await unwrap(supabase.rpc('get_trade_up_options'))) as unknown[]).map(
      (o) => {
        const r = o as Record<string, unknown>
        return {
          tier: r.tier as RarityKey,
          next: r.next as RarityKey,
          available: Number(r.available) || 0,
          pool: Number(r.pool) || 0,
        } satisfies TradeUpOption
      }
    )
  )
  const refreshOptions = options.refresh
  // Opening or trading gifts changes what can be traded in.
  const giftState = game.data
    ? `${game.data.gift_count ?? 0}:${game.data.earned}`
    : null
  useEffect(() => {
    if (giftState) void refreshOptions()
  }, [giftState, refreshOptions])
  const [busy, setBusy] = useState<RarityKey | null>(null)

  const rows = (options.data ?? []).filter((o) => o.available > 0)
  if (rows.length === 0) return null

  const tradeUp = async (o: TradeUpOption) => {
    setBusy(o.tier)
    try {
      const { data, error } = await supabase.rpc('trade_up_gifts', {
        p_tier: o.tier,
      })
      // P0001 = our own RAISE with a player-facing message.
      if (error)
        throw new Error(
          error.code === 'P0001' ? error.message : 'Try again in a moment.'
        )
      const id = (data as { id?: string } | null)?.id
      void Haptics.notificationAsync(
        Haptics.NotificationFeedbackType.Success
      ).catch(() => {})
      await game.refresh()
      void refreshOptions()
      if (id) game.openGiftIds([id])
    } catch (e) {
      Alert.alert(
        'Trade-up didn’t go through',
        e instanceof Error ? e.message : 'Try again in a moment.'
      )
    } finally {
      setBusy(null)
    }
  }

  const confirm = (o: TradeUpOption) => {
    const from = rarity(o.tier).label
    const to = rarity(o.next).label
    Alert.alert(
      `Trade ${NEEDED} ${from} for 1 ${to}?`,
      `Your ${NEEDED} cheapest gifted ${from} shares go back. ${to} draw: ${tradeUpOdds(o.pool)}.`,
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Trade up', onPress: () => void tradeUp(o) },
      ]
    )
  }

  return (
    <View style={{ gap: 10 }}>
      <Text variant="headline">Trade up</Text>
      <View
        style={{
          backgroundColor: c.surface,
          borderRadius: radius.card,
          padding: 16,
          gap: 14,
        }}
      >
        {rows.map((o) => {
          const from = rarity(o.tier)
          const to = rarity(o.next)
          const ready = o.available >= NEEDED && o.pool > 0
          return (
            <View
              key={o.tier}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}
            >
              <View style={{ flex: 1, gap: 2 }}>
                <Text variant="label" weight="700">
                  <Text variant="label" weight="700" color={from.color}>
                    {`${NEEDED} ${from.label}`}
                  </Text>
                  {' → '}
                  <Text variant="label" weight="700" color={to.color}>
                    {`1 ${to.label}`}
                  </Text>
                </Text>
                <Text variant="caption" color={c.text2}>
                  {ready
                    ? tradeUpOdds(o.pool)
                    : `${Math.min(o.available, NEEDED)}/${NEEDED} gifted shares`}
                </Text>
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Trade ${NEEDED} ${from.label} shares for 1 ${to.label} gift`}
                accessibilityState={{ disabled: !ready || busy !== null }}
                disabled={!ready || busy !== null}
                onPress={() => confirm(o)}
                hitSlop={{ top: 4, bottom: 4 }}
                style={{
                  minHeight: 36,
                  minWidth: 44,
                  paddingHorizontal: 14,
                  borderRadius: radius.pill,
                  backgroundColor: ready ? c.ink : c.bg,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                {busy === o.tier ? (
                  <ActivityIndicator color={c.onInk} />
                ) : ready ? (
                  <Text variant="label" weight="700" color={c.onInk}>
                    Trade
                  </Text>
                ) : (
                  <Icon name="lock" size={14} color={c.text3} />
                )}
              </Pressable>
            </View>
          )
        })}
      </View>
    </View>
  )
}
