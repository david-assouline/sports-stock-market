import { useEffect } from 'react'
import { useGame } from '@/lib/game'
import { GameProgress } from '@/components/game-progress'
import { Link, Redirect } from 'expo-router'
import { Pressable, useWindowDimensions, View } from 'react-native'

import { Coins } from '@/components/coin'
import { ActivityLinks } from '@/components/activity-links'
import { RealizedPnl } from '@/components/realized-pnl'
import { LineChart } from '@/components/line-chart'
import { Logo } from '@/components/logo'
import { TeamRow } from '@/components/team-row'
import { Text } from '@/components/text'
import { UnrealizedPnl } from '@/components/unrealized-pnl'
import { Screen, StateNote, StreakChip } from '@/components/ui'
import { usePortfolio, usePortfolioHistory } from '@/lib/queries'
import { useInvestingSummary } from '@/lib/investing'
import { useTheme } from '@/theme/theme'
import { useAuth } from '@/lib/auth'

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
  const rewardTotal = game.data?.earned
  const refreshPortfolio = portfolio.refresh
  useEffect(() => {
    if (rewardTotal !== undefined) void refreshPortfolio()
  }, [rewardTotal, refreshPortfolio])
  const p = portfolio.data
  const up = (p?.dayChange ?? 0) >= 0
  const series = [...(history.data ?? []), ...(p ? [p.total] : [])]
  // The chart is colored by its own period change, not just today's.
  const chartUp = (series[series.length - 1] ?? 0) >= (series[0] ?? 0)

  return (
    <Screen
      refreshing={
        portfolio.refreshing || history.refreshing || investing.refreshing
      }
      onRefresh={() =>
        Promise.all([
          portfolio.refresh(),
          history.refresh(),
          investing.refresh(),
          game.refresh(true),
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
          <Link href="/achievements" asChild>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="View streak and achievements"
            >
              <StreakChip days={game.data.streak} />
            </Pressable>
          </Link>
        ) : null}
      </View>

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
            <Text variant="caption" color={c.text3}>
              Portfolio · play money
            </Text>
            <Coins value={p.total} variant="hero" decimals={2} />
            <View
              style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}
            >
              <Text variant="label" color={up ? c.gain : c.loss}>
                {up ? '▲' : '▼'}
              </Text>
              <Coins
                value={Math.abs(p.dayChange)}
                variant="label"
                color={up ? c.gain : c.loss}
                decimals={2}
              />
              <Text variant="label" color={up ? c.gain : c.loss}>
                ({Math.abs(p.dayChangePct).toFixed(2)}%) today
              </Text>
            </View>
          </View>

          {series.length > 2 ? (
            <LineChart
              data={series}
              width={width - 44}
              height={130}
              color={chartUp ? c.gain : c.loss}
            />
          ) : (
            <View
              style={{
                height: 96,
                borderRadius: 20,
                backgroundColor: c.surface,
                alignItems: 'center',
                justifyContent: 'center',
                paddingHorizontal: 24,
              }}
            >
              <Text variant="caption" color={c.text3} align="center">
                Your chart fills in as daily snapshots come in.
              </Text>
            </View>
          )}

          <UnrealizedPnl
            value={p.total - p.balance}
            cost={p.holdings.reduce((sum, h) => sum + h.totalCost, 0)}
          />
          <RealizedPnl query={investing} />
          <ActivityLinks />

          <View style={{ flexDirection: 'row', gap: 10 }}>
            <View
              style={{
                flex: 1,
                borderRadius: 16,
                backgroundColor: c.surface,
                padding: 12,
              }}
            >
              <Text variant="caption" color={c.text3}>
                Balance
              </Text>
              <Coins value={p.balance} variant="headline" decimals={2} />
            </View>
            <View
              style={{
                flex: 1,
                borderRadius: 16,
                backgroundColor: c.surface,
                padding: 12,
              }}
            >
              <Text variant="caption" color={c.text3}>
                In teams
              </Text>
              <Coins
                value={p.total - p.balance}
                variant="headline"
                decimals={2}
              />
            </View>
          </View>
        </>
      )}

      <Text variant="headline">Your teams</Text>
      {p && p.holdings.length === 0 ? (
        <View style={{ gap: 12 }}>
          <StateNote empty="You don't own any teams yet. Pick one to start." />
          <Link href="/market" asChild>
            <Pressable
              accessibilityRole="button"
              style={{
                height: 52,
                borderRadius: 16,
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
      ) : (
        <View style={{ gap: 14 }}>
          {p?.holdings.map((h) =>
            h.team ? (
              <TeamRow
                key={h.teamId}
                team={h.team}
                subtitle={`${h.quantity} shares`}
                value={h.value}
                cost={h.totalCost}
              />
            ) : null
          )}
        </View>
      )}
      <GameProgress />
    </Screen>
  )
}
