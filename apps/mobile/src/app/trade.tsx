import {
  accessibleTeamColor,
  formatCoins,
  formatCoinsText,
  formatPercent,
  radius,
  unrealizedPnl,
} from '@sporty/brand'
import * as Haptics from 'expo-haptics'
import { router, useLocalSearchParams } from 'expo-router'
import { useRef, useState } from 'react'
import { ActivityIndicator, Pressable, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { Coins } from '@/components/coin'
import { TeamTile } from '@/components/team-tile'
import { CardHeadline, ShareCard, useShareCard } from '@/components/share-card'
import { Text } from '@/components/text'
import { StateNote } from '@/components/ui'
import { trade, usePortfolio } from '@/lib/queries'
import { useGame } from '@/lib/game'
import { trackEvent } from '@/lib/analytics'
import { TradeFailure, TradeSubmission } from '@/lib/trade-state'
import { useTheme } from '@/theme/theme'

const QUICK = [1, 5, 10] as const

export default function TradeSheet() {
  const { id, side } = useLocalSearchParams<{
    id: string
    side: 'buy' | 'sell'
  }>()
  const isBuy = side !== 'sell'
  const { c } = useTheme()
  const insets = useSafeAreaInsets()
  const portfolio = usePortfolio()
  const game = useGame()
  const [qty, setQty] = useState(1)
  const submission = useRef(new TradeSubmission())
  const [uncertain, setUncertain] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [sale, setSale] = useState<{ gain: number; gainPct: number } | null>(
    null
  )
  const card = useShareCard()

  const data = portfolio.data
  const team = data?.market.find((t) => t.id === id)
  const holding = data?.holdings.find((h) => h.teamId === id)

  if (!data || !team) {
    return (
      <View style={{ flex: 1, padding: 22, backgroundColor: c.bg }}>
        <StateNote
          empty={data ? 'Team unavailable.' : undefined}
          loading={portfolio.loading}
          error={portfolio.error}
          onRetry={() => void portfolio.refresh()}
          retrying={portfolio.refreshing}
          stale={portfolio.data !== undefined}
        />
      </View>
    )
  }

  const tint = accessibleTeamColor(team.color)
  const owned = holding?.quantity ?? 0
  const maxQty = Math.max(
    0,
    Math.min(500, isBuy ? Math.floor(data.balance / team.price) : owned)
  )
  const total = Math.round(team.price * qty * 100) / 100
  const balanceAfter = isBuy ? data.balance - total : data.balance + total
  const saleCost =
    holding && owned > 0
      ? Math.round(((holding.totalCost * qty) / owned) * 100) / 100
      : 0
  const estimatedPnl = unrealizedPnl(total, saleCost)
  const canSubmit =
    qty >= 1 &&
    qty <= maxQty &&
    !busy &&
    !uncertain &&
    !team.isLocked &&
    !portfolio.error &&
    !portfolio.refreshing

  const set = (n: number) => {
    if (busy || uncertain) return
    setError(null)
    setQty(Math.max(1, Math.min(n, Math.max(1, maxQty))))
  }

  const submit = async () => {
    if (!canSubmit || !submission.current.begin()) return
    setBusy(true)
    setError(null)
    let result: Awaited<ReturnType<typeof trade>>
    try {
      result = await trade(isBuy ? 'buy' : 'sell', team.id, qty)
    } catch (e) {
      submission.current.reject(e)
      const unknown = !(e instanceof TradeFailure) || e.uncertain
      setUncertain(unknown)
      setError(
        unknown
          ? 'We could not confirm this trade. Check Activity before placing another order.'
          : e.message
      )
      void Haptics.notificationAsync(
        Haptics.NotificationFeedbackType.Error
      ).catch(() => {})
      setBusy(false)
      return
    }
    // The server confirmed the trade. Refresh/telemetry failure cannot undo it
    // or unlock this sheet for another submission.
    void trackEvent({
      name: 'trade_complete',
      side: isBuy ? 'buy' : 'sell',
      sport: team.league,
    })
    void game.refresh().catch(() => {})
    void Haptics.notificationAsync(
      Haptics.NotificationFeedbackType.Success
    ).catch(() => {})
    if (!isBuy && result.realized_gain !== undefined) {
      setSale({
        gain: Number(result.realized_gain),
        gainPct: Number(result.realized_gain_pct),
      })
      setBusy(false)
    } else router.back()
  }

  if (sale) {
    return (
      <View
        style={{
          flex: 1,
          padding: 22,
          paddingTop: 32,
          paddingBottom: insets.bottom + 16,
          backgroundColor: c.bg,
          gap: 18,
        }}
      >
        <Text variant="headline">
          Sold {qty} shares of {team.teamName}
        </Text>
        <Coins
          value={sale.gain}
          variant="display"
          color={sale.gain > 0 ? c.gain : sale.gain < 0 ? c.loss : c.text2}
          signed
          decimals={2}
        />
        <Text variant="body" color={c.text2}>
          Realized P&amp;L · {formatPercent(sale.gainPct)}
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Share your sale"
          disabled={card.sharing}
          onPress={() =>
            card.share(
              `Sold ${team.fullName}. Realized P&L: ${formatCoinsText(sale.gain, { signed: true })} (${formatPercent(sale.gainPct)}) on Sporty Stocks. sportystocks.com`
            )
          }
          style={{
            height: 54,
            borderRadius: radius.button,
            backgroundColor: c.ink,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Text variant="label" weight="700" color={c.onInk}>
            {card.sharing ? 'Preparing…' : 'Share this trade'}
          </Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          onPress={() => router.back()}
          style={{
            minHeight: 48,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Text variant="label" weight="700">
            Done
          </Text>
        </Pressable>
        <ShareCard cardRef={card.ref} background={tint}>
          <Text variant="overline" color="#FFFFFF">
            Sold {team.fullName}
          </Text>
          <CardHeadline>{formatPercent(sale.gainPct)}</CardHeadline>
          <Coins
            value={sale.gain}
            variant="title"
            signed
            color="#FFFFFF"
            coinColor="#FFFFFF"
            decimals={2}
          />
          <Text variant="body" color="#FFFFFF">
            Realized P&amp;L · {data.profile.username}
          </Text>
        </ShareCard>
      </View>
    )
  }

  return (
    <View
      style={{
        flex: 1,
        backgroundColor: c.bg,
        paddingHorizontal: 22,
        paddingTop: 28,
        paddingBottom: insets.bottom + 16,
        gap: 18,
      }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <TeamTile ticker={team.ticker} color={team.color} size={44} />
        <View style={{ flex: 1 }}>
          <Text variant="headline">
            {isBuy ? 'Buy' : 'Sell'} {team.teamName}
          </Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
            <Coins
              value={team.price}
              variant="caption"
              color={c.text3}
              decimals={2}
            />
            <Text variant="caption" color={c.text3}>
              per share{!isBuy ? ` · you own ${owned}` : ''}
            </Text>
          </View>
        </View>
      </View>

      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <Stepper label="Fewer shares" text="−" onPress={() => set(qty - 1)} />
        <View style={{ alignItems: 'center' }}>
          <Text
            variant="display"
            style={{ fontSize: 72, lineHeight: 76 }}
            accessibilityLabel={`${qty} shares`}
          >
            {qty}
          </Text>
          <Text variant="caption" color={c.text3}>
            shares
          </Text>
        </View>
        <Stepper label="More shares" text="+" onPress={() => set(qty + 1)} />
      </View>

      <View style={{ flexDirection: 'row', gap: 8 }}>
        {QUICK.map((q) => (
          <Chip
            key={q}
            label={String(q)}
            active={qty === q}
            onPress={() => set(q)}
          />
        ))}
        <Chip
          label="Max"
          active={qty === maxQty && maxQty > 0}
          onPress={() => set(maxQty)}
        />
      </View>

      <View
        style={{
          borderRadius: radius.card - 2,
          backgroundColor: c.surface,
          padding: 16,
          gap: 10,
        }}
      >
        <Row label={isBuy ? 'Cost' : 'You receive'} value={total} />
        <Row label="Balance after" value={balanceAfter} />
        {!isBuy && holding && qty <= owned ? (
          <View style={{ gap: 4 }}>
            <Text variant="caption" color={c.text3}>
              Estimated realized P&amp;L
            </Text>
            <View
              style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}
            >
              <Coins
                value={estimatedPnl.amount}
                signed
                decimals={2}
                variant="label"
                color={
                  estimatedPnl.amount > 0
                    ? c.gain
                    : estimatedPnl.amount < 0
                      ? c.loss
                      : c.text2
                }
              />
              <Text variant="caption" color={c.text2}>
                {estimatedPnl.percent === null
                  ? '—'
                  : formatPercent(estimatedPnl.percent)}
              </Text>
            </View>
            <Text variant="caption" color={c.text3}>
              Based on the current price. Final P&amp;L appears after selling.
            </Text>
          </View>
        ) : null}
      </View>

      {portfolio.error ? (
        <StateNote
          error={portfolio.error}
          stale
          onRetry={portfolio.refresh}
          retrying={portfolio.refreshing}
        />
      ) : null}
      {uncertain ? (
        <Pressable
          accessibilityRole="button"
          onPress={() => router.replace('/activity')}
          style={{ minHeight: 44, justifyContent: 'center' }}
        >
          <Text variant="label" weight="700">
            Check Activity
          </Text>
        </Pressable>
      ) : null}
      {error ? (
        <Text variant="caption" color={c.loss}>
          {error}
        </Text>
      ) : maxQty === 0 ? (
        <Text variant="caption" color={c.text3}>
          {isBuy
            ? `You need at least ${formatCoins(team.price, { decimals: 2 })} SC for one share.`
            : "You don't own any shares."}
        </Text>
      ) : (
        <Text variant="caption" color={c.text3} align="center">
          Play money only. No real money is ever involved.
        </Text>
      )}

      <Pressable
        accessibilityRole="button"
        disabled={!canSubmit}
        onPress={submit}
        style={{
          marginTop: 'auto',
          height: 56,
          borderRadius: radius.button,
          backgroundColor: isBuy ? tint : c.ink,
          opacity: canSubmit ? 1 : 0.4,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        {busy ? (
          <ActivityIndicator color={isBuy ? '#FFFFFF' : c.onInk} />
        ) : (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Text
              variant="label"
              weight="700"
              color={isBuy ? '#FFFFFF' : c.onInk}
            >
              {isBuy ? 'Buy' : 'Sell'} {qty} ·
            </Text>
            <Coins
              value={total}
              variant="label"
              weight="700"
              color={isBuy ? '#FFFFFF' : c.onInk}
              coinColor={isBuy ? '#FFFFFF' : c.onInk}
              decimals={2}
            />
          </View>
        )}
      </Pressable>
    </View>
  )
}

function Stepper({
  label,
  text,
  onPress,
}: {
  label: string
  text: string
  onPress: () => void
}) {
  const { c } = useTheme()
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={{
        width: 56,
        height: 56,
        borderRadius: 18,
        backgroundColor: c.surface,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Text variant="title">{text}</Text>
    </Pressable>
  )
}

function Chip({
  label,
  active,
  onPress,
}: {
  label: string
  active: boolean
  onPress: () => void
}) {
  const { c } = useTheme()
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      onPress={onPress}
      style={{
        flex: 1,
        minHeight: 44,
        borderRadius: 12,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: active ? c.ink : c.surface,
      }}
    >
      <Text variant="label" weight="600" color={active ? c.onInk : c.text}>
        {label}
      </Text>
    </Pressable>
  )
}

function Row({ label, value }: { label: string; value: number }) {
  const { c } = useTheme()
  return (
    <View
      style={{
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
      }}
    >
      <Text variant="body" color={c.text2}>
        {label}
      </Text>
      <Coins value={value} variant="label" weight="700" decimals={2} />
    </View>
  )
}
