import { radius, sportName } from '@sporty/brand'
import * as Haptics from 'expo-haptics'
import { router } from 'expo-router'
import { useEffect, useRef, useState } from 'react'
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  View,
} from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { Coins } from '@/components/coin'
import { Button } from '@/components/form'
import { TeamTile } from '@/components/team-tile'
import { Text } from '@/components/text'
import { trackEvent } from '@/lib/analytics'
import { getAccountOrigin } from '@/lib/guest-origin'
import { useAuth } from '@/lib/auth'
import { useGame } from '@/lib/game'
import {
  budgetOptions,
  defaultBudget,
  type OrderLeg,
  type PortfolioOrder,
  teamsLeftOut,
} from '@/lib/portfolio-order'
import {
  type OrderSource,
  placePortfolioOrder,
  previewPortfolioOrder,
} from '@/lib/portfolio-order-rpc'
import { useProfile } from '@/lib/queries'
import { TradeFailure, TradeSubmission } from '@/lib/trade-state'
import { useTheme } from '@/theme/theme'

/**
 * One sheet for "Copy portfolio" and the starter portfolio: pick an amount,
 * see exactly what would be bought, confirm once. The server places every buy
 * in one transaction, so there is no client loop of separate orders.
 */
export function PortfolioOrderSheet({
  source,
  visible,
  onClose,
  preferredBudget = 250,
  onBought,
}: {
  source: OrderSource
  visible: boolean
  onClose: () => void
  preferredBudget?: number
  /** Called once after the server confirms the order. */
  onBought?: () => void
}) {
  const { c } = useTheme()
  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      <View style={{ flex: 1, backgroundColor: c.bg }}>
        {visible ? (
          <SheetBody
            source={source}
            onClose={onClose}
            preferredBudget={preferredBudget}
            onBought={onBought}
          />
        ) : null}
      </View>
    </Modal>
  )
}

type Preview =
  | { key: string; budget: number; order: PortfolioOrder; error: null }
  | { key: string; budget: number; order: null; error: string }

function SheetBody({
  source,
  onClose,
  preferredBudget,
  onBought,
}: {
  source: OrderSource
  onClose: () => void
  preferredBudget: number
  onBought?: () => void
}) {
  const { c } = useTheme()
  const insets = useSafeAreaInsets()
  const profile = useProfile()
  const game = useGame()
  const { session } = useAuth()
  const balance = profile.data?.balance
  const [picked, setBudget] = useState<number | null>(null)
  const fallback =
    balance === undefined ? 0 : defaultBudget(balance, preferredBudget)
  const budget = picked ?? (fallback > 0 ? fallback : null)
  // Bumped to reload the same amount (retry, or after a rejected order).
  const [nonce, setNonce] = useState(0)
  const [preview, setPreview] = useState<Preview | null>(null)
  // Callers pass a fresh object each render; only its identity key matters.
  const sourceRef = useRef(source)
  useEffect(() => {
    sourceRef.current = source
  })
  const sourceKey = source.kind === 'copy' ? `copy:${source.userId}` : 'starter'
  const submission = useRef(new TradeSubmission())
  const [busy, setBusy] = useState(false)
  const [uncertain, setUncertain] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [bought, setBought] = useState<PortfolioOrder | null>(null)

  const previewKey = budget === null ? null : `${sourceKey}:${budget}:${nonce}`
  useEffect(() => {
    if (budget === null || previewKey === null || bought) return
    let live = true
    previewPortfolioOrder(sourceRef.current, budget).then(
      (order) => {
        if (live) setPreview({ key: previewKey, budget, order, error: null })
      },
      (e: unknown) => {
        if (live)
          setPreview({
            key: previewKey,
            budget,
            order: null,
            error:
              e instanceof Error ? e.message : 'Could not load the preview.',
          })
      }
    )
    return () => {
      live = false
    }
  }, [budget, previewKey, bought])
  const loadingPreview = budget !== null && preview?.key !== previewKey
  const reloadPreview = () => setNonce((n) => n + 1)

  const close = () => {
    if (busy) return
    onClose()
  }

  const current =
    preview && preview.budget === budget && preview.order ? preview.order : null
  const canConfirm =
    !!current && !loadingPreview && !busy && !uncertain && budget !== null

  const confirm = async () => {
    if (!canConfirm || budget === null) return
    if (!submission.current.begin()) return
    void trackEvent({ name: 'trade_attempt', side: 'buy' })
    setBusy(true)
    setError(null)
    let result: PortfolioOrder
    try {
      result = await placePortfolioOrder(source, budget)
    } catch (e) {
      submission.current.reject(e)
      const unknown = !(e instanceof TradeFailure) || e.uncertain
      setUncertain(unknown)
      void trackEvent({
        name: 'trade_failed',
        outcome: unknown ? 'unknown' : 'rejected',
      })
      setError(e instanceof Error ? e.message : 'Try again.')
      void Haptics.notificationAsync(
        Haptics.NotificationFeedbackType.Error
      ).catch(() => {})
      setBusy(false)
      // A rejection can mean prices or locks changed: show the fresh plan.
      if (!unknown) reloadPreview()
      return
    }
    // Confirmed. Follow-up refreshes can't undo it or reopen the button.
    for (const leg of result.legs)
      void trackEvent({
        name: 'trade_buy',
        ticker: leg.ticker,
        sport: sportName(leg.league),
        quantity: leg.quantity,
        amount: leg.cost,
      })
    const first = result.legs[0]
    if (result.isFirstTrade && first) {
      const createdAt = session?.user.created_at
      void getAccountOrigin(createdAt).then((origin) =>
        trackEvent({
          name: 'first_trade',
          side: 'buy',
          sport: sportName(first.league),
          accountCreatedAt: createdAt,
          origin,
        })
      )
    }
    void game.refresh().catch(() => {})
    void Haptics.notificationAsync(
      Haptics.NotificationFeedbackType.Success
    ).catch(() => {})
    setBought(result)
    setBusy(false)
    onBought?.()
  }

  const title =
    source.kind === 'copy' ? `Copy ${source.username}` : 'Starter portfolio'
  const subtitle =
    source.kind === 'copy'
      ? 'Their team mix, scaled to your coins.'
      : 'Your team plus a few more across sports.'

  if (bought)
    return (
      <View
        style={{
          flex: 1,
          paddingHorizontal: 22,
          paddingTop: 28,
          paddingBottom: insets.bottom + 16,
          gap: 16,
        }}
      >
        <Text variant="overline" color={c.text3}>
          {source.kind === 'copy' ? `Copied ${source.username}` : 'Done'}
        </Text>
        <Text variant="title" accessibilityRole="header">
          You bought {bought.legs.length}{' '}
          {bought.legs.length === 1 ? 'team' : 'teams'}.
        </Text>
        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={{ gap: 6 }}
          showsVerticalScrollIndicator={false}
        >
          {bought.legs.map((leg) => (
            <LegRow key={leg.teamId} leg={leg} />
          ))}
        </ScrollView>
        <Totals spent={bought.spent} left={bought.balanceAfter} />
        <Button
          label="View my portfolio"
          onPress={() => {
            onClose()
            router.navigate('/')
          }}
        />
        <Button label="Done" variant="plain" onPress={onClose} />
      </View>
    )

  const options = balance === undefined ? [] : budgetOptions(balance)
  const leftOut = current ? teamsLeftOut(current) : 0

  return (
    <View
      style={{
        flex: 1,
        paddingHorizontal: 22,
        paddingTop: 28,
        paddingBottom: insets.bottom + 16,
        gap: 16,
      }}
    >
      <View style={{ gap: 4 }}>
        <Text variant="headline" accessibilityRole="header" numberOfLines={1}>
          {title}
        </Text>
        <Text variant="caption" color={c.text3}>
          {subtitle}
        </Text>
      </View>

      {profile.error && balance === undefined ? (
        <Text variant="caption" color={c.loss}>
          {profile.error}
        </Text>
      ) : balance !== undefined && options.length === 0 ? (
        <Text variant="body" color={c.text2}>
          You need at least 1 Sporty Coin to buy.
        </Text>
      ) : (
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {options.map((o) => (
            <BudgetChip
              key={o.key}
              label={o.label}
              amount={o.amount}
              active={budget === o.amount}
              disabled={busy || uncertain}
              onPress={() => {
                setError(null)
                setBudget(o.amount)
              }}
            />
          ))}
        </View>
      )}

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ gap: 6 }}
        showsVerticalScrollIndicator={false}
      >
        {current ? (
          current.legs.map((leg) => <LegRow key={leg.teamId} leg={leg} />)
        ) : loadingPreview || budget === null ? (
          balance === undefined && profile.error ? null : (
            <ActivityIndicator
              color={c.text3}
              style={{ paddingVertical: 32 }}
            />
          )
        ) : preview?.error ? (
          <View style={{ gap: 8, paddingVertical: 12 }}>
            <Text variant="body" color={c.text2}>
              {preview.error}
            </Text>
            <Pressable
              accessibilityRole="button"
              onPress={reloadPreview}
              style={{ minHeight: 44, justifyContent: 'center' }}
            >
              <Text variant="label" weight="700">
                Retry
              </Text>
            </Pressable>
          </View>
        ) : null}
        {leftOut > 0 ? (
          <Text variant="caption" color={c.text3}>
            {leftOut} of their teams are locked or don&apos;t fit this amount.
          </Text>
        ) : null}
      </ScrollView>

      {current ? (
        <Totals spent={current.spent} left={current.balanceAfter} />
      ) : null}
      {error ? (
        <Text variant="caption" color={c.loss}>
          {error}
        </Text>
      ) : null}
      {uncertain ? (
        <Pressable
          accessibilityRole="button"
          onPress={() => {
            onClose()
            router.push('/activity')
          }}
          style={{ minHeight: 44, justifyContent: 'center' }}
        >
          <Text variant="label" weight="700">
            Check Activity
          </Text>
        </Pressable>
      ) : null}
      <Button
        label={
          current
            ? `Buy ${current.legs.length} ${current.legs.length === 1 ? 'team' : 'teams'}`
            : 'Buy'
        }
        busy={busy}
        disabled={!canConfirm}
        onPress={() => void confirm()}
      />
      <Button label="Cancel" variant="plain" disabled={busy} onPress={close} />
    </View>
  )
}

function BudgetChip({
  label,
  amount,
  active,
  disabled,
  onPress,
}: {
  label: string
  amount: number
  active: boolean
  disabled: boolean
  onPress: () => void
}) {
  const { c } = useTheme()
  const fg = active ? c.onInk : c.text
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={
        label === 'All'
          ? `All your coins, ${amount} Sporty Coins`
          : `${amount} Sporty Coins`
      }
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
        opacity: disabled && !active ? 0.45 : 1,
      }}
    >
      {label === 'All' ? (
        <Text variant="label" weight="600" color={fg}>
          All
        </Text>
      ) : (
        <Coins
          value={amount}
          variant="label"
          weight="600"
          color={fg}
          coinColor={active ? c.onInk : undefined}
        />
      )}
    </Pressable>
  )
}

function LegRow({ leg }: { leg: OrderLeg }) {
  const { c } = useTheme()
  return (
    <View
      style={{
        minHeight: 52,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
      }}
    >
      <TeamTile
        ticker={leg.ticker}
        color={leg.color}
        league={leg.league}
        secondary={leg.secondaryColor}
        size={40}
      />
      <View style={{ flex: 1, gap: 2 }}>
        <Text variant="label" weight="700" numberOfLines={1}>
          {leg.teamName}
        </Text>
        <Text variant="caption" color={c.text3}>
          {leg.quantity.toLocaleString()}{' '}
          {leg.quantity === 1 ? 'share' : 'shares'}
        </Text>
      </View>
      <Coins value={leg.cost} variant="label" weight="700" decimals={2} />
    </View>
  )
}

function Totals({ spent, left }: { spent: number; left: number }) {
  const { c } = useTheme()
  const row = (label: string, value: number) => (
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
  return (
    <View
      style={{
        borderRadius: radius.card,
        backgroundColor: c.surface,
        padding: 16,
        gap: 10,
      }}
    >
      {row('Cost', spent)}
      {row('Available after', left)}
    </View>
  )
}
