import {
  STARTING_BALANCE,
  accessibleTeamColor,
  canBuyAt,
  CHAMPION_PAYOUT_PER_SHARE,
  coinsLabel,
  formatCoinsText,
  formatOdds,
  MIN_BUY_PRICE,
  formatPercent,
  radius,
  sportName,
  unrealizedPnl,
} from '@sporty/brand'
import AsyncStorage from '@react-native-async-storage/async-storage'
import * as Haptics from 'expo-haptics'
import { router, useLocalSearchParams } from 'expo-router'
import { useEffect, useRef, useState } from 'react'
import { ActivityIndicator, Animated, Pressable, View } from 'react-native'
import { useReducedMotion } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { Button } from '@/components/form'
import { useAuth } from '@/lib/auth'
import { useRequireAccount } from '@/lib/return-to'
import { tradeQuantity } from '@/lib/pending-destination'
import { Coins } from '@/components/coin'
import { BuyReceipt } from '@/components/buy-receipt'
import { TradeLockNote } from '@/components/lock-chip'
import { TeamTile } from '@/components/team-tile'
import { CardHeadline, ShareCard, useShareCard } from '@/components/share-card'
import { Text } from '@/components/text'
import { ChangeChip, Segmented, StateNote } from '@/components/ui'
import { trade, useMarket, usePortfolio } from '@/lib/queries'
import { useGame } from '@/lib/game'
import { askForReviewAtHighPoint } from '@/lib/review-prompt'
import { trackEvent } from '@/lib/analytics'
import { getAccountOrigin } from '@/lib/guest-origin'
import {
  SPEND_CHOICES,
  sharesForCoins,
  TradeFailure,
  TradeSubmission,
} from '@/lib/trade-state'
import { effectConfetti } from '@/lib/cosmetic-look'
import { useMyEffect } from '@/lib/cosmetics'
import { useTheme } from '@/theme/theme'

const QUICK = [1, 5, 10] as const
const MODE_KEY = 'sporty.tradeMode'
type TradeMode = 'Shares' | 'Coins'

export default function TradeSheet() {
  const {
    id,
    side,
    qty: initialQty,
  } = useLocalSearchParams<{
    id: string
    side: 'buy' | 'sell'
    qty?: string
  }>()
  const isBuy = side !== 'sell'
  const { c } = useTheme()
  const insets = useSafeAreaInsets()
  const { session } = useAuth()
  const guest = !session
  const requireAccount = useRequireAccount('trade')
  const market = useMarket(guest)
  const portfolio = usePortfolio()
  const source = guest ? market : portfolio
  const [firstBuy, setFirstBuy] = useState(false)
  // A regular buy's receipt: what was bought and what it pays.
  const [bought, setBought] = useState<{ qty: number; cost: number } | null>(
    null
  )
  useEffect(() => {
    if (guest && isBuy) void trackEvent({ name: 'trade_preview' })
  }, [guest, isBuy, id])
  const game = useGame()
  const [qty, setQty] = useState(() => tradeQuantity(initialQty))
  const effect = useMyEffect()
  // Buying can be sized in shares or in coins; the last choice is kept.
  const [mode, setMode] = useState<TradeMode>('Shares')
  useEffect(() => {
    void AsyncStorage.getItem(MODE_KEY)
      .then((v) => {
        if (v === 'Coins') setMode('Coins')
      })
      .catch(() => {})
  }, [])
  const chooseMode = (m: TradeMode) => {
    setMode(m)
    void AsyncStorage.setItem(MODE_KEY, m).catch(() => {})
  }
  const submission = useRef(new TradeSubmission())
  const [uncertain, setUncertain] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [sale, setSale] = useState<{ gain: number; gainPct: number } | null>(
    null
  )
  const card = useShareCard('sale')

  const data =
    guest && market.data
      ? {
          market: market.data,
          balance: STARTING_BALANCE,
          holdings: [],
          profile: { username: '' },
        }
      : portfolio.data
  const team = data?.market.find((t) => t.id === id)
  const holding = data?.holdings.find((h) => h.teamId === id)

  if (!data || !team) {
    return (
      <View style={{ flex: 1, padding: 22, backgroundColor: c.bg }}>
        <StateNote
          empty={data ? 'Team unavailable.' : undefined}
          loading={source.loading}
          error={source.error}
          onRetry={() => void source.refresh()}
          retrying={source.refreshing}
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
  const byCoins = isBuy && mode === 'Coins'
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
    (!guest || isBuy) &&
    !busy &&
    !uncertain &&
    !team.isLocked &&
    !(isBuy && !canBuyAt(team.price)) &&
    !source.error &&
    !source.refreshing

  const set = (n: number) => {
    if (busy || uncertain) return
    setError(null)
    setQty(Math.max(1, Math.min(n, Math.max(1, maxQty))))
  }

  const submit = async () => {
    if (!canSubmit) return
    if (
      !requireAccount({
        pathname: '/trade',
        params: { id: team.id, side: 'buy', qty: String(qty) },
      })
    )
      return
    if (!submission.current.begin()) return
    void trackEvent({ name: 'trade_attempt', side: isBuy ? 'buy' : 'sell' })
    setBusy(true)
    setError(null)
    let result: Awaited<ReturnType<typeof trade>>
    try {
      result = await trade(isBuy ? 'buy' : 'sell', team.id, qty)
    } catch (e) {
      submission.current.reject(e)
      const unknown = !(e instanceof TradeFailure) || e.uncertain
      setUncertain(unknown)
      void trackEvent({
        name: 'trade_failed',
        outcome: unknown ? 'unknown' : 'rejected',
      })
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
      name: isBuy ? 'trade_buy' : 'trade_sell',
      ticker: team.ticker,
      sport: sportName(team.league),
      quantity: qty,
      amount: total,
    })
    if (result.is_first_trade === true) {
      const createdAt = session?.user.created_at
      void getAccountOrigin(createdAt).then((origin) =>
        trackEvent({
          name: 'first_trade',
          side: isBuy ? 'buy' : 'sell',
          sport: sportName(team.league),
          accountCreatedAt: createdAt,
          origin,
        })
      )
    }
    void game.refresh().catch(() => {})
    void Haptics.notificationAsync(
      Haptics.NotificationFeedbackType.Success
    ).catch(() => {})
    if (isBuy && result.is_first_trade === true) {
      setFirstBuy(true)
      setBusy(false)
    } else if (!isBuy && result.realized_gain !== undefined) {
      // A missing percentage (no cost basis) shows no chip rather than NaN%.
      const gainPct = Number(result.realized_gain_pct)
      setSale({
        gain: Number(result.realized_gain),
        gainPct: Number.isFinite(gainPct) ? gainPct : 0,
      })
      if (Number(result.realized_gain) > 0)
        void askForReviewAtHighPoint(game.data?.best_streak ?? 0)
      setBusy(false)
    } else if (isBuy) {
      setBought({ qty, cost: total })
      setBusy(false)
    } else router.back()
  }

  if (firstBuy)
    return (
      <View
        style={{
          flex: 1,
          padding: 22,
          paddingTop: 40,
          backgroundColor: c.bg,
          gap: 18,
        }}
      >
        <TeamTile
          ticker={team.ticker}
          color={team.color}
          league={team.league}
          size={64}
        />
        <Text variant="title">Your first team is in.</Text>
        <Text variant="body" color={c.text2}>
          You own {qty} {team.teamName} {qty === 1 ? 'share' : 'shares'}. Follow
          your portfolio as team prices move.
        </Text>
        <Text variant="body" color={c.text2}>
          Come back after your team plays to see its latest price and your
          portfolio change.
        </Text>
        <Button label="View my portfolio" onPress={() => router.replace('/')} />
      </View>
    )

  if (bought)
    return (
      <BuyReceipt
        team={team}
        qty={bought.qty}
        cost={bought.cost}
        owned={(holding?.quantity ?? 0) + bought.qty}
        onDone={() => router.back()}
      />
    )

  if (sale) {
    const won = sale.gain > 0
    return (
      <View
        style={{
          flex: 1,
          padding: 22,
          paddingTop: 40,
          paddingBottom: insets.bottom + 16,
          backgroundColor: c.bg,
          gap: 14,
          alignItems: 'center',
        }}
      >
        {/* Celebrate loudly, lose quietly: confetti only for a profit. */}
        <View
          style={{
            width: '100%',
            height: 120,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          {won ? (
            <Confetti
              {...effectConfetti(effect, [
                tint,
                team.secondaryColor ?? c.gain,
                c.gain,
                c.text3,
              ])}
            />
          ) : null}
          <TeamTile
            ticker={team.ticker}
            color={team.color}
            league={team.league}
            secondary={team.secondaryColor}
            size={64}
          />
        </View>
        <Text variant="overline" color={c.text3}>
          Sold · {team.ticker}
        </Text>
        <Text variant="title" align="center" accessibilityRole="header">
          {won
            ? `Sold the ${team.teamName} for a gain.`
            : `Sold ${qty} ${team.teamName} ${qty === 1 ? 'share' : 'shares'}.`}
        </Text>
        <Coins
          value={sale.gain}
          variant="display"
          weight="800"
          color={won ? c.gain : sale.gain < 0 ? c.loss : c.text2}
          signed
          decimals={2}
        />
        {sale.gainPct !== 0 ? <ChangeChip pct={sale.gainPct} /> : null}
        <Text variant="body" color={c.text2} align="center">
          On {qty} {qty === 1 ? 'share' : 'shares'}. The coins are ready to
          trade.
        </Text>
        <View style={{ marginTop: 'auto', width: '100%', gap: 6 }}>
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
              {card.sharing
                ? 'Preparing…'
                : won
                  ? 'Share the win'
                  : 'Share this trade'}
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
        </View>
        <ShareCard cardRef={card.ref} background={tint}>
          <TeamTile
            ticker={team.ticker}
            color={team.color}
            league={team.league}
            secondary={team.secondaryColor}
            onTeamColor
            size={56}
          />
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
        <TeamTile
          ticker={team.ticker}
          color={team.color}
          league={team.league}
          secondary={team.secondaryColor}
          size={44}
        />
        <View style={{ flex: 1 }}>
          <Text variant="headline">
            {guest ? 'Preview' : isBuy ? 'Buy' : 'Sell'} {team.teamName}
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

      {!guest ? (
        <TradeLockNote
          locksAt={team.locksAt}
          isLocked={team.isLocked}
          lockReason={team.lockReason}
        />
      ) : null}

      {guest ? (
        <Text variant="body" color={c.text2}>
          Create a free account to buy. Nothing to deposit or withdraw.
        </Text>
      ) : null}
      {isBuy ? (
        <Segmented
          options={['Shares', 'Coins'] as const}
          value={byCoins ? 'Coins' : 'Shares'}
          onChange={chooseMode}
          accessibilityLabel={(m) => `Buy by ${m.toLowerCase()}`}
        />
      ) : null}
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <Stepper label="Fewer shares" text="−" onPress={() => set(qty - 1)} />
        <View
          style={{
            flexGrow: 1,
            flexShrink: 1,
            flexBasis: 0,
            alignItems: 'center',
          }}
        >
          {byCoins ? (
            // Four-figure amounts drop a size so they fit between the steppers.
            <Coins
              value={total}
              variant={total < 1000 ? 'hero' : 'title'}
              decimals={2}
            />
          ) : (
            <Text
              testID="trade-quantity"
              variant="display"
              style={{ fontSize: 72, lineHeight: 76 }}
              accessibilityLabel={`${qty} shares`}
            >
              {qty}
            </Text>
          )}
          <Text variant="caption" color={c.text3}>
            {byCoins ? `= ${qty} ${qty === 1 ? 'share' : 'shares'}` : 'shares'}
          </Text>
        </View>
        <Stepper label="More shares" text="+" onPress={() => set(qty + 1)} />
      </View>

      <View style={{ flexDirection: 'row', gap: 8 }}>
        {byCoins
          ? SPEND_CHOICES.map((coins) => {
              const n = sharesForCoins(coins, team.price, maxQty)
              return (
                <Chip
                  key={coins}
                  label=""
                  coins={coins}
                  accessibilityLabel={`Spend up to ${coinsLabel(coins)}`}
                  active={n > 0 && qty === n}
                  disabled={n === 0}
                  onPress={() => set(n)}
                />
              )
            })
          : QUICK.map((q) => (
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

      {isBuy ? (
        // What the buy is for, said big: the payout if they win it all.
        <View style={{ alignItems: 'center', gap: 2 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Text variant="headline">Pays</Text>
            <Coins
              value={qty * CHAMPION_PAYOUT_PER_SHARE}
              variant="headline"
              decimals={0}
            />
            <Text variant="headline">if they win</Text>
          </View>
          <Text variant="caption" color={c.text3}>
            {formatOdds(team.probability)} championship odds
          </Text>
        </View>
      ) : null}

      <View
        style={{
          borderRadius: radius.card,
          backgroundColor: c.surface,
          padding: 16,
          gap: 10,
        }}
      >
        <Row label={isBuy ? 'Cost' : 'You receive'} value={total} />
        <Row label="Available after" value={balanceAfter} />
        {!isBuy && holding && qty <= owned ? (
          <View style={{ gap: 4 }}>
            <Text variant="overline" color={c.text3}>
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

      {source.error ? (
        <StateNote
          error={source.error}
          stale
          onRetry={source.refresh}
          retrying={source.refreshing}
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
      ) : isBuy && !canBuyAt(team.price) ? (
        <View
          style={{
            flexDirection: 'row',
            flexWrap: 'wrap',
            alignItems: 'center',
            gap: 4,
          }}
        >
          <Text variant="caption" color={c.text3}>
            Sell only. Buying opens at
          </Text>
          <Coins
            value={MIN_BUY_PRICE}
            variant="caption"
            color={c.text3}
            decimals={2}
          />
        </View>
      ) : maxQty === 0 ? (
        isBuy ? (
          <View
            style={{
              flexDirection: 'row',
              flexWrap: 'wrap',
              alignItems: 'center',
              gap: 4,
            }}
          >
            <Text variant="caption" color={c.text3}>
              You need at least
            </Text>
            <Coins
              value={team.price}
              variant="caption"
              color={c.text3}
              decimals={2}
            />
            <Text variant="caption" color={c.text3}>
              for one share.
            </Text>
          </View>
        ) : (
          <Text variant="caption" color={c.text3}>
            You don&apos;t own any shares.
          </Text>
        )
      ) : null}

      <Pressable
        testID="trade-submit"
        accessibilityRole="button"
        disabled={!canSubmit}
        accessibilityState={{ disabled: !canSubmit }}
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
              {guest
                ? 'Create account to continue'
                : `${isBuy ? 'Buy' : 'Sell'} ${qty} ·`}
            </Text>
            {!guest ? (
              <Coins
                value={total}
                variant="label"
                weight="700"
                color={isBuy ? '#FFFFFF' : c.onInk}
                coinColor={isBuy ? '#FFFFFF' : c.onInk}
                decimals={2}
              />
            ) : null}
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
        borderRadius: radius.button,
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
  disabled = false,
  accessibilityLabel,
  coins,
}: {
  label: string
  /** Shown as a coin amount (with the glyph) instead of the label. */
  coins?: number
  active: boolean
  onPress: () => void
  disabled?: boolean
  accessibilityLabel?: string
}) {
  const { c } = useTheme()
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ selected: active, disabled }}
      disabled={disabled}
      onPress={onPress}
      style={{
        flex: 1,
        minHeight: 44,
        borderRadius: radius.avatar,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: active ? c.ink : c.surface,
        opacity: disabled ? 0.4 : 1,
      }}
    >
      {coins !== undefined ? (
        <Coins
          value={coins}
          variant="label"
          weight="600"
          decimals={0}
          color={active ? c.onInk : c.text}
          coinColor={active ? c.onInk : undefined}
        />
      ) : (
        <Text variant="label" weight="600" color={active ? c.onInk : c.text}>
          {label}
        </Text>
      )}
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

// Fixed spots around the crest so the burst reads the same every time.
const CONFETTI = [
  { x: -118, y: -38, w: 8, h: 14, r: -24 },
  { x: -84, y: 30, w: 7, h: 7, r: 0 },
  { x: -60, y: -52, w: 6, h: 6, r: 0 },
  { x: -104, y: 4, w: 6, h: 12, r: 40 },
  { x: 58, y: -50, w: 6, h: 6, r: 0 },
  { x: 96, y: -30, w: 8, h: 14, r: 28 },
  { x: 118, y: 14, w: 7, h: 7, r: 0 },
  { x: 76, y: 38, w: 6, h: 12, r: -36 },
] as const

/** Static team-colored confetti that pops in once around the crest. */
function Confetti({
  colors,
  double = false,
}: {
  colors: string[]
  /** The Shop's Big burst: a second, wider ring of pieces. */
  double?: boolean
}) {
  const reduceMotion = useReducedMotion()
  const [pop] = useState(() => new Animated.Value(reduceMotion ? 1 : 0))
  useEffect(() => {
    if (reduceMotion) return
    Animated.spring(pop, {
      toValue: 1,
      friction: 5,
      tension: 80,
      useNativeDriver: true,
    }).start()
  }, [pop, reduceMotion])

  return (
    <View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{ position: 'absolute', left: '50%', top: '50%' }}
    >
      {(double
        ? [
            ...CONFETTI,
            ...CONFETTI.map((p) => ({
              ...p,
              x: p.x * 1.5,
              y: p.y * 1.6,
              r: -p.r,
            })),
          ]
        : CONFETTI
      ).map((p, i) => (
        <Animated.View
          key={i}
          style={{
            position: 'absolute',
            width: p.w,
            height: p.h,
            borderRadius: p.w === p.h ? p.w / 2 : 2,
            backgroundColor: colors[i % colors.length],
            opacity: pop,
            transform: [
              {
                translateX: pop.interpolate({
                  inputRange: [0, 1],
                  outputRange: [0, p.x],
                }),
              },
              {
                translateY: pop.interpolate({
                  inputRange: [0, 1],
                  outputRange: [0, p.y],
                }),
              },
              { rotate: `${p.r}deg` },
            ],
          }}
        />
      ))}
    </View>
  )
}
