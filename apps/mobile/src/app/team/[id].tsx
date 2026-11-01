import {
  accessibleTeamColor,
  accessibleChartColor,
  canBuyAt,
  CHAMPION_PAYOUT_PER_SHARE,
  formatCoinsText,
  formatOdds,
  formatPercent,
  MIN_BUY_PRICE,
  radius,
  unrealizedPnl,
} from '@sporty/brand'
import { Link, router, useLocalSearchParams } from 'expo-router'
import { useState } from 'react'
import { Pressable, useWindowDimensions, View } from 'react-native'
// Gesture handler's ScrollView so the chart's scrub and the page scroll
// negotiate who owns a touch.
import { ScrollView } from 'react-native-gesture-handler'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { StatusBar } from 'expo-status-bar'

import { Coins } from '@/components/coin'
import { ActivityLinks } from '@/components/activity-links'
import { TeamGameCard } from '@/components/team-game'
import { TeamHolders } from '@/components/team-holders'
import { PriceAlertCard, WatchStar } from '@/components/watch-controls'
import { Icon } from '@/components/icon'
import { LineChart } from '@/components/line-chart'
import { PriceChart } from '@/components/price-chart'
import {
  CardHeadline,
  CardSparkline,
  ShareCard,
  useShareCard,
} from '@/components/share-card'
import { TeamTile } from '@/components/team-tile'
import { Text } from '@/components/text'
import { ChangeChip, StateNote } from '@/components/ui'
import { useAuth } from '@/lib/auth'
import { useRecordQuest } from '@/lib/game'
import { useMarket, usePortfolio, useTeamHistory } from '@/lib/queries'
import { useWatchlist } from '@/lib/watchlist'
import { useTheme } from '@/theme/theme'

const RANGES = [
  { label: '1W', days: 7 },
  { label: '1M', days: 30 },
  { label: '3M', days: 90 },
] as const

export default function TeamScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const { c } = useTheme()
  const insets = useSafeAreaInsets()
  const { width } = useWindowDimensions()
  const [range, setRange] = useState<(typeof RANGES)[number]>(RANGES[0])
  const card = useShareCard('position')

  const { session } = useAuth()
  const guest = !session
  const watchlist = useWatchlist()
  // Daily quest: open a team that plays today (the server checks the game).
  useRecordQuest('team-today', id)

  // The market snapshot inside usePortfolio already holds every team; guests
  // have no portfolio, so they read the public market directly.
  const portfolio = usePortfolio()
  const market = useMarket(guest)
  const teams = guest ? market : portfolio
  const history = useTeamHistory(id, range.days)
  // A quiet week has no rows; fall back to the longest range rather than an
  // empty chart.
  const quiet = !!history.data && history.data.length === 0 && range.days < 90
  const longest = useTeamHistory(quiet ? id : undefined, 90)
  const shown = quiet ? RANGES[RANGES.length - 1]! : range

  const holding = portfolio.data?.holdings.find((h) => h.teamId === id)
  const team =
    holding?.team ??
    (guest ? market.data : portfolio.data?.market)?.find((t) => t.id === id)
  const tint = accessibleTeamColor(team?.color)

  if (!team) {
    return (
      <View
        style={{
          flex: 1,
          backgroundColor: c.bg,
          paddingTop: insets.top + 60,
          paddingHorizontal: 22,
        }}
      >
        <StateNote
          loading={teams.loading}
          error={teams.error ?? (teams.data ? 'Team not found.' : null)}
          onRetry={teams.refresh}
          retrying={teams.refreshing}
        />
      </View>
    )
  }

  const series = withCurrentPrice(
    quiet ? longest.data : history.data,
    team.price,
    shown.days
  )
  const points = series?.map((p) => p.price) ?? team.sparkline
  const watch = watchlist.data?.get(team.id)
  const returnPct =
    holding && holding.totalCost > 0
      ? ((holding.value - holding.totalCost) / holding.totalCost) * 100
      : 0

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      {/* White status bar over the team-colored header. */}
      <StatusBar style="light" />
      <ScrollView
        contentContainerStyle={{ paddingBottom: insets.bottom + 110 }}
      >
        <View
          style={{
            backgroundColor: tint,
            paddingTop: insets.top + 8,
            paddingHorizontal: 22,
            paddingBottom: 22,
            gap: 14,
          }}
        >
          {/* One row for back, logo and name keeps the price above the fold. */}
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Back"
              onPress={() => router.back()}
              hitSlop={8}
              style={{
                minWidth: 28,
                minHeight: 44,
                justifyContent: 'center',
              }}
            >
              <Text
                variant="title"
                weight="600"
                color="#FFFFFF"
                style={{ fontSize: 40, lineHeight: 42 }}
              >
                ‹
              </Text>
            </Pressable>
            {/* White ring so the crest stands out on the team-colored header. */}
            <TeamTile
              ticker={team.ticker}
              color={team.color}
              league={team.league}
              secondary={team.secondaryColor}
              onTeamColor
              size={44}
            />
            <View style={{ flex: 1 }}>
              <Text
                variant="headline"
                color="#FFFFFF"
                accessibilityRole="header"
                numberOfLines={2}
              >
                {team.fullName}
              </Text>
            </View>
            {guest ? null : (
              <WatchStar
                teamId={team.id}
                teamName={team.teamName}
                watching={!!watchlist.data?.has(team.id)}
                onChange={watchlist.refresh}
              />
            )}
          </View>
          <Coins
            value={team.price}
            variant="hero"
            color="#FFFFFF"
            coinColor="#FFFFFF"
            decimals={2}
          />
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <ChangeChip pct={team.changePct} onColor />
            {team.price > 0 ? (
              <Text variant="label" weight="600" color="#FFFFFF">
                {formatOdds(team.probability)} championship odds
              </Text>
            ) : null}
          </View>
        </View>

        <View style={{ padding: 22, gap: 16 }}>
          {teams.error ? (
            <StateNote
              error={teams.error}
              stale
              onRetry={teams.refresh}
              retrying={teams.refreshing}
            />
          ) : null}
          {history.error ? (
            <StateNote
              error={history.error}
              stale={history.data !== undefined}
              onRetry={history.refresh}
              retrying={history.refreshing}
            />
          ) : null}
          {series ? (
            <PriceChart
              data={series}
              width={width - 44}
              height={200}
              color={accessibleChartColor(tint, c.bg)}
              showTime={shown.days <= 7}
            />
          ) : points.length > 1 ? (
            // Market sparkline until the dated history arrives.
            <LineChart
              data={points}
              width={width - 44}
              height={200}
              color={accessibleChartColor(tint, c.bg)}
            />
          ) : (
            <StateNote
              loading={history.loading}
              empty={history.error ? undefined : 'No price history yet.'}
            />
          )}
          <View style={{ flexDirection: 'row', gap: 8 }}>
            {RANGES.map((r) => (
              <Pressable
                key={r.label}
                accessibilityRole="button"
                accessibilityState={{ selected: r.label === shown.label }}
                onPress={() => setRange(r)}
                // 36pt chip, 44pt touch target.
                hitSlop={{ top: 4, bottom: 4 }}
                style={{
                  minWidth: 56,
                  minHeight: 36,
                  alignItems: 'center',
                  justifyContent: 'center',
                  borderRadius: radius.chip,
                  backgroundColor:
                    r.label === shown.label ? tint : 'transparent',
                }}
              >
                <Text
                  variant="mono"
                  weight="700"
                  color={r.label === shown.label ? '#FFFFFF' : c.text3}
                >
                  {r.label}
                </Text>
              </Pressable>
            ))}
          </View>

          {!team.isLocked && !canBuyAt(team.price) ? (
            <View
              style={{
                flexDirection: 'row',
                flexWrap: 'wrap',
                gap: 4,
                alignItems: 'center',
                borderRadius: radius.card,
                backgroundColor: c.surface,
                padding: 14,
              }}
            >
              <Icon name="lock" size={18} color={c.text} />
              <Text variant="caption" color={c.text2}>
                Sell only. Buying opens at
              </Text>
              <Coins
                value={MIN_BUY_PRICE}
                variant="caption"
                color={c.text2}
                decimals={2}
              />
            </View>
          ) : null}

          {team.isLocked ? (
            <View
              style={{
                flexDirection: 'row',
                gap: 10,
                alignItems: 'center',
                borderRadius: radius.card,
                backgroundColor: c.surface,
                padding: 14,
              }}
            >
              <Icon name="lock" size={18} color={c.text} />
              <Text variant="caption" color={c.text2} style={{ flex: 1 }}>
                Trading is paused.{' '}
                {team.lockReason ?? 'Game in progress or about to start.'}
              </Text>
            </View>
          ) : null}

          {holding && holding.quantity > 0 ? (
            <PositionCard
              quantity={holding.quantity}
              value={holding.value}
              cost={holding.totalCost}
              averageCost={holding.averageCost}
            />
          ) : null}

          {watch && !guest ? (
            <PriceAlertCard
              teamId={team.id}
              price={team.price}
              watch={watch}
              onChange={watchlist.refresh}
            />
          ) : null}

          <TeamHolders teamId={team.id} />

          {/* Trade history and live games are account-only reads. */}
          {guest ? null : (
            <>
              <ActivityLinks teamId={team.id} />
              <TeamGameCard teamId={team.id} />
            </>
          )}

          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
            <Coins
              value={CHAMPION_PAYOUT_PER_SHARE}
              variant="caption"
              color={c.text3}
              decimals={0}
            />
            <Text variant="caption" color={c.text3} style={{ flexShrink: 1 }}>
              a share if they win the championship
            </Text>
          </View>
          {holding && holding.quantity > 0 ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Share your position"
              disabled={card.sharing}
              onPress={() =>
                card.share(
                  `I'm backing ${team.fullName} on Sporty Stocks: ${formatCoinsText(holding.value)}, ${formatPercent(returnPct)} return. sportystocks.com`
                )
              }
              style={{
                minHeight: 48,
                borderRadius: radius.button,
                backgroundColor: c.surface,
                alignItems: 'center',
                justifyContent: 'center',
                flexDirection: 'row',
                gap: 8,
              }}
            >
              <Icon name="share" size={18} color={c.text} />
              <Text variant="label" weight="700">
                {card.sharing ? 'Preparing…' : 'Share position'}
              </Text>
            </Pressable>
          ) : null}
        </View>
      </ScrollView>

      <View
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          bottom: 0,
          flexDirection: 'row',
          gap: 10,
          paddingHorizontal: 22,
          paddingTop: 12,
          paddingBottom: insets.bottom + 12,
          backgroundColor: c.bg,
        }}
      >
        <Pressable
          accessibilityRole="button"
          disabled={team.isLocked || !canBuyAt(team.price)}
          accessibilityState={{
            disabled: team.isLocked || !canBuyAt(team.price),
          }}
          onPress={() => {
            router.push({
              pathname: '/trade',
              params: { id: team.id, side: 'buy' },
            })
          }}
          style={{
            flex: 1,
            height: 54,
            borderRadius: radius.button,
            backgroundColor: tint,
            opacity: team.isLocked || !canBuyAt(team.price) ? 0.4 : 1,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Text variant="label" weight="700" color="#FFFFFF">
            Buy
          </Text>
        </Pressable>
        <Link
          href={{ pathname: '/trade', params: { id: team.id, side: 'sell' } }}
          asChild
          disabled={team.isLocked || !holding}
        >
          <Pressable
            accessibilityRole="button"
            disabled={team.isLocked || !holding}
            style={{
              flex: 1,
              height: 54,
              borderRadius: radius.button,
              backgroundColor: c.surface,
              opacity: team.isLocked || !holding ? 0.4 : 1,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Text variant="label" weight="700">
              Sell
            </Text>
          </Pressable>
        </Link>
      </View>
      {holding && holding.quantity > 0 ? (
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
            Backing {team.fullName}
          </Text>
          <CardHeadline>{formatPercent(returnPct)}</CardHeadline>
          <Coins
            value={holding.value}
            variant="title"
            color="#FFFFFF"
            coinColor="#FFFFFF"
            decimals={0}
          />
          <CardSparkline data={points} />
          <Text variant="body" color="#FFFFFF">
            {portfolio.data?.profile.username} · My position
          </Text>
        </ShareCard>
      ) : null}
    </View>
  )
}

/** The player's stake: unrealized gain/loss up top, the numbers beneath. */
function PositionCard({
  quantity,
  value,
  cost,
  averageCost,
}: {
  quantity: number
  value: number
  cost: number
  averageCost: number
}) {
  const { c } = useTheme()
  const pnl = unrealizedPnl(value, cost)
  const color = pnl.amount > 0 ? c.gain : pnl.amount < 0 ? c.loss : c.text2

  return (
    <View
      style={{
        backgroundColor: c.surface,
        borderRadius: radius.card,
        padding: 16,
        gap: 14,
      }}
    >
      <Text variant="overline" color={c.text3}>
        Your position
      </Text>
      <View
        style={{
          flexDirection: 'row',
          flexWrap: 'wrap',
          alignItems: 'center',
          gap: 10,
        }}
      >
        <Coins value={value} variant="title" weight="800" decimals={2} />
        {pnl.percent !== null && pnl.amount !== 0 ? (
          <ChangeChip pct={pnl.percent} />
        ) : null}
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', rowGap: 14 }}>
        <Stat label="Shares" value={String(quantity)} />
        <Stat label="Gain" coins={pnl.amount} color={color} signed />
        <Stat label="Avg cost" coins={averageCost} />
        <Stat
          label="Payout if they win"
          coins={quantity * CHAMPION_PAYOUT_PER_SHARE}
          decimals={0}
        />
      </View>
    </View>
  )
}

function Stat({
  label,
  value,
  coins,
  decimals = 2,
  color,
  signed,
}: {
  label: string
  value?: string
  coins?: number
  decimals?: number
  color?: string
  signed?: boolean
}) {
  const { c } = useTheme()
  return (
    <View style={{ width: '50%', gap: 2 }}>
      <Text variant="caption" color={c.text3}>
        {label}
      </Text>
      {coins !== undefined ? (
        <Coins
          value={coins}
          variant="label"
          weight="700"
          decimals={decimals}
          color={color}
          signed={signed}
        />
      ) : (
        <Text variant="label" weight="700">
          {value}
        </Text>
      )}
    </View>
  )
}

/**
 * End the line at today's price so a quiet stretch still draws, and give a
 * team with no rows at all a flat line instead of an empty chart.
 */
function withCurrentPrice(
  rows: { t: number; price: number }[] | undefined,
  price: number,
  days: number
) {
  if (!rows) return null
  const now = Date.now()
  const last = rows[rows.length - 1]
  if (rows.length === 0)
    return [
      { t: now - days * 86_400_000, price },
      { t: now, price },
    ]
  return last && last.price === price && now - last.t < 3_600_000
    ? rows.length > 1
      ? rows
      : [{ t: now - days * 86_400_000, price }, ...rows]
    : [...rows, { t: now, price }]
}
