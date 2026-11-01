import { useEffect, useState } from 'react'
import { useGame } from '@/lib/game'
import { GameProgress } from '@/components/game-progress'
import { CallItCard } from '@/components/call-it-card'
import { DraftEntryCard } from '@/components/draft-entry-card'
import { RecapEntryCard } from '@/components/recap-entry-card'
import { GiftButton, GiftCard } from '@/components/gift-button'
import { MyGamesToday } from '@/components/my-games'
import { StarterPortfolioCard } from '@/components/starter-portfolio-card'
import { Link, Redirect } from 'expo-router'
import { Pressable, useWindowDimensions, View } from 'react-native'

import { radius } from '@sporty/brand'

import { Coins } from '@/components/coin'
import { LineChart } from '@/components/line-chart'
import { Logo } from '@/components/logo'
import { TeamRow } from '@/components/team-row'
import { Text } from '@/components/text'
import { PerformanceCard } from '@/components/performance-card'
import { Screen, StateNote, StreakChip } from '@/components/ui'
import { usePortfolio, usePortfolioHistory } from '@/lib/queries'
import { useInvestingSummary } from '@/lib/investing'
import { useTheme } from '@/theme/theme'
import { useAuth } from '@/lib/auth'
import { askForPushPermission } from '@/lib/notifications'
import { askForReviewAtHighPoint } from '@/lib/review-prompt'
import { useFavoriteTeam } from '@/lib/favorite-team'
import {
  ActivityFilters,
  MarketActivityList,
} from '@/components/market-activity'
import { MarketMovers } from '@/components/market-movers'
import { type ActivityScope, useMarketActivity } from '@/lib/market-activity'

// Guests have no portfolio yet, so they start on the market instead.
export default function HomeRoute() {
  const { session } = useAuth()
  return session ? <HomeScreen /> : <Redirect href="/market" />
}

function HomeScreen() {
  const { c } = useTheme()
  const { width } = useWindowDimensions()
  const portfolio = usePortfolio()
  const history = usePortfolioHistory()
  const investing = useInvestingSummary()
  const game = useGame()
  const favorite = useFavoriteTeam()
  const [activityScope, setActivityScope] = useState<ActivityScope>('everyone')
  const activity = useMarketActivity(activityScope)
  const rewardTotal = game.data?.earned
  const refreshPortfolio = portfolio.refresh
  const refreshInvesting = investing.refresh
  useEffect(() => {
    if (rewardTotal !== undefined) {
      void refreshPortfolio()
      void refreshInvesting()
    }
  }, [rewardTotal, refreshPortfolio, refreshInvesting])
  const p = portfolio.data
  // Ask for real push permission once today's gift has been opened: the
  // player has just seen what a push would be for.
  const giftOpened =
    !!game.data?.opened_today && !game.gifts.some((g) => g.kind === 'daily')
  useEffect(() => {
    if (giftOpened) void askForPushPermission()
  }, [giftOpened])
  // A week-long streak is a high point worth a rating prompt.
  const streak = game.data?.streak ?? 0
  useEffect(() => {
    if (streak >= 7) void askForReviewAtHighPoint(streak)
  }, [streak])
  const dayChange = p?.dayChange ?? 0
  // Green is for gains only: a flat day (0.00 once rounded) stays neutral.
  const dayFlat = Math.round(dayChange * 100) === 0
  const up = dayChange > 0
  const dayTone = dayFlat ? c.text3 : up ? c.gain : c.loss
  const series = [...(history.data ?? []), ...(p ? [p.total] : [])]
  // The chart is colored by its own period change, not just today's.
  const chartChange = (series[series.length - 1] ?? 0) - (series[0] ?? 0)
  const chartTone =
    Math.round(chartChange * 100) === 0
      ? c.text3
      : chartChange > 0
        ? c.gain
        : c.loss

  return (
    <Screen
      refreshing={
        portfolio.refreshing ||
        history.refreshing ||
        investing.refreshing ||
        activity.refreshing
      }
      onRefresh={() =>
        Promise.all([
          portfolio.refresh(),
          history.refresh(),
          investing.refresh(),
          game.refresh(true),
          activity.refresh(),
        ])
      }
    >
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <Logo size={30} />
        {game.data ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <GiftButton />
            <Link href="/achievements" asChild>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="View streak and achievements"
              >
                <StreakChip days={game.data.streak} />
              </Pressable>
            </Link>
          </View>
        ) : null}
      </View>

      <GiftCard />

      {p && portfolio.error ? (
        <StateNote
          error={portfolio.error}
          stale
          onRetry={portfolio.refresh}
          retrying={portfolio.refreshing}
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
      {!p ? (
        <StateNote
          loading={portfolio.loading}
          error={portfolio.error}
          onRetry={() => void portfolio.refresh()}
          retrying={portfolio.refreshing}
          stale={portfolio.data !== undefined}
        />
      ) : (
        <>
          <View style={{ gap: 2 }}>
            <Text variant="overline" color={c.text3}>
              Portfolio
            </Text>
            <Coins value={p.total} variant="hero" decimals={2} />
            <View
              style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}
            >
              {dayFlat ? null : (
                <Text variant="label" color={dayTone}>
                  {up ? '▲' : '▼'}
                </Text>
              )}
              <Coins
                value={Math.abs(p.dayChange)}
                variant="label"
                color={dayTone}
                decimals={2}
              />
              <Text variant="label" color={dayTone}>
                ({Math.abs(p.dayChangePct).toFixed(2)}%) today
              </Text>
            </View>
          </View>

          {series.length > 2 ? (
            <LineChart
              data={series}
              width={width - 44}
              height={130}
              color={chartTone}
            />
          ) : (
            <View
              style={{
                height: 96,
                borderRadius: radius.card,
                backgroundColor: c.surface,
                alignItems: 'center',
                justifyContent: 'center',
                paddingHorizontal: 24,
              }}
            >
              <Text variant="caption" color={c.text3} align="center">
                Your chart starts tomorrow.
              </Text>
            </View>
          )}
        </>
      )}

      {/* What you own sits right under the total it adds up to. */}
      {p && p.holdings.length > 0 ? (
        <View style={{ gap: 14 }}>
          <Text variant="headline">Your teams</Text>
          {p.holdings.map((h) =>
            h.team ? (
              <TeamRow
                key={h.teamId}
                team={h.team}
                subtitle={`${h.quantity} ${h.quantity === 1 ? 'share' : 'shares'}`}
                value={h.value}
                cost={h.totalCost}
                showLock
              />
            ) : null
          )}
        </View>
      ) : null}

      {p ? (
        <StarterPortfolioCard
          balance={p.balance}
          holdingsValue={p.total - p.balance}
          onBought={() => {
            void portfolio.refresh()
            void investing.refresh()
          }}
        />
      ) : null}
      <CallItCard />
      <RecapEntryCard />
      <DraftEntryCard />
      {p ? (
        <MyGamesToday
          market={p.market}
          teams={[
            ...p.holdings.flatMap((h) =>
              h.team ? [{ team: h.team, quantity: h.quantity }] : []
            ),
            ...(favorite && !p.holdings.some((h) => h.teamId === favorite.id)
              ? [{ team: favorite, quantity: 0 }]
              : []),
          ]}
        />
      ) : null}
      {portfolio.error && !p ? null : <MarketMovers teams={p?.market} />}
      <View style={{ gap: 12 }}>
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 8,
          }}
        >
          <Text variant="headline">Around the market</Text>
          <Link href="/market-activity" asChild>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="View all market activity"
              style={{ minHeight: 44, justifyContent: 'center' }}
            >
              <Text variant="caption" weight="700">
                View all →
              </Text>
            </Pressable>
          </Link>
        </View>
        <ActivityFilters scope={activityScope} onChange={setActivityScope} />
        <MarketActivityList query={activity} scope={activityScope} />
      </View>
      {p && p.holdings.length === 0 ? (
        <View style={{ gap: 12 }}>
          <Text variant="headline">Your teams</Text>
          <StateNote empty="You don't own any teams yet. Pick one to start." />
          <Link href="/market" asChild>
            <Pressable
              accessibilityRole="button"
              style={{
                height: 52,
                borderRadius: radius.button,
                backgroundColor: c.ink,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Text variant="label" weight="700" color={c.onInk}>
                Browse the market
              </Text>
            </Pressable>
          </Link>
        </View>
      ) : null}
      {p ? (
        <PerformanceCard
          balance={p.balance}
          invested={p.total - p.balance}
          cost={p.holdings.reduce((sum, h) => sum + h.totalCost, 0)}
          realized={investing}
        />
      ) : null}
      <GameProgress />
    </Screen>
  )
}
