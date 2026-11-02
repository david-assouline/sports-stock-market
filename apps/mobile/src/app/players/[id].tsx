import {
  formatCoins,
  formatPercent,
  radius,
  unrealizedPnl,
} from '@sporty/brand'
import { router, useLocalSearchParams } from 'expo-router'
import { useState, type ReactNode } from 'react'
import { Alert, Pressable, View } from 'react-native'

import { FriendStreaks } from '@/components/friend-streaks'
import { DuelProfileSection } from '@/components/head-to-head'
import { PlayerBadges } from '@/components/player-badges'
import { SendShare } from '@/components/send-share'
import { Coins } from '@/components/coin'
import { PerformanceCard } from '@/components/performance-card'
import { PlayerMenu } from '@/components/player-menu'
import { FollowButton, PlayerRow } from '@/components/player-row'
import { HoldingsRing } from '@/components/holdings-ring'
import { TeamTile } from '@/components/team-tile'
import { Text } from '@/components/text'
import {
  Avatar,
  BackHeader,
  Screen,
  Segmented,
  StateNote,
} from '@/components/ui'
import {
  blockPlayer,
  type PlayerHolding,
  type PlayerTrade,
  timeAgo,
  unblockPlayer,
  useFollowList,
  usePlayerProfile,
} from '@/lib/social'
import { useTheme } from '@/theme/theme'
import { useInvestingSummary } from '@/lib/investing'
import { useMarket } from '@/lib/queries'
import { PlayerHeader, playerMeta, TeamChip } from '@/components/player-header'
import { Button } from '@/components/form'
import { PortfolioOrderSheet } from '@/components/portfolio-order-sheet'
import { useCanCopyPortfolio } from '@/lib/portfolio-order-rpc'
import { useRecordQuest } from '@/lib/game'

const CONNECTIONS = ['Followers', 'Following'] as const

export default function PlayerScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const { c } = useTheme()
  const profile = usePlayerProfile(id)
  const investing = useInvestingSummary(id)
  const market = useMarket()
  const p = profile.data
  const secondaryById = new Map(
    (market.data ?? []).map((t) => [t.id, t.secondaryColor] as const)
  )
  const [connection, setConnection] =
    useState<(typeof CONNECTIONS)[number]>('Followers')
  const list = useFollowList(
    p?.id,
    connection === 'Followers' ? 'followers' : 'following'
  )
  const [safetyBusy, setSafetyBusy] = useState(false)
  const canCopy = useCanCopyPortfolio(p && !p.isMe ? p.id : undefined)
  const [copying, setCopying] = useState(false)
  // Daily quest: visiting someone you follow (the server checks the follow).
  useRecordQuest('friend', p?.id, !!p && !p.isMe && p.isFollowing)

  const setBlocked = async (block: boolean) => {
    if (!p || safetyBusy) return
    setSafetyBusy(true)
    try {
      await (block ? blockPlayer(p.id) : unblockPlayer(p.id))
      await profile.refresh()
    } catch (error) {
      Alert.alert(
        block ? 'Could not block' : 'Could not unblock',
        error instanceof Error ? error.message : 'Try again.'
      )
    } finally {
      setSafetyBusy(false)
    }
  }

  const confirmBlock = () => {
    if (!p) return
    Alert.alert(
      `Block ${p.username}?`,
      'You will stop following each other, and they will be hidden from your leaderboards, search and follow lists. They are not told.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Block',
          style: 'destructive',
          onPress: () => void setBlocked(true),
        },
      ]
    )
  }

  if (!p) {
    return (
      <Screen refreshing={profile.refreshing} onRefresh={profile.refresh}>
        <BackHeader />
        <StateNote
          loading={profile.loading}
          error={profile.error}
          onRetry={() => void profile.refresh()}
          retrying={profile.refreshing}
          stale={profile.data !== undefined}
        />
      </Screen>
    )
  }

  if (p.isBlocked) {
    return (
      <Screen refreshing={profile.refreshing} onRefresh={profile.refresh}>
        <BackHeader />
        <View style={{ alignItems: 'center', gap: 8 }}>
          <Avatar name={p.username} avatarKey={p.avatarKey} size={76} />
          <Text variant="title" weight="800">
            {p.username}
          </Text>
          <Text color={c.text2} style={{ textAlign: 'center' }}>
            You blocked this player. Unblock them to see their profile again.
          </Text>
        </View>
        <SafetyButton
          label={`Unblock ${p.username}`}
          onPress={() => void setBlocked(false)}
          busy={safetyBusy}
        />
      </Screen>
    )
  }

  const favoriteTeam =
    market.data?.find((t) => t.id === p.favoriteTeamId) ?? null
  const gainColor = p.gainPct > 0 ? c.gain : p.gainPct < 0 ? c.loss : c.text3
  const openReport = () =>
    router.push({
      pathname: '/players/report',
      params: { id: p.id, username: p.username },
    })

  return (
    <Screen
      refreshing={profile.refreshing || investing.refreshing}
      onRefresh={() => Promise.all([profile.refresh(), investing.refresh()])}
    >
      <PlayerHeader
        back
        userId={p.id}
        name={p.username}
        avatarKey={p.avatarKey}
        meta={[playerMeta(p.joinedAt, p.rank), p.followsMe ? 'Follows you' : '']
          .filter(Boolean)
          .join(' · ')}
        team={favoriteTeam}
        chip={<TeamChip team={favoriteTeam} />}
        right={
          !p.isMe ? (
            <PlayerMenu
              username={p.username}
              blocked={p.isBlocked}
              busy={safetyBusy}
              onReport={openReport}
              onToggleBlock={
                p.isBlocked ? () => void setBlocked(false) : confirmBlock
              }
              onColor={!!favoriteTeam}
            />
          ) : null
        }
      />
      {profile.error ? (
        <StateNote
          error={profile.error}
          stale
          onRetry={profile.refresh}
          retrying={profile.refreshing}
        />
      ) : null}

      {!p.isMe ? (
        <FollowButton
          userId={p.id}
          username={p.username}
          following={p.isFollowing}
          wide
        />
      ) : null}
      <FriendStreaks userId={p.id} username={p.username} isMe={p.isMe} />
      <DuelProfileSection
        userId={p.id}
        username={p.username}
        isMe={p.isMe}
        mutual={p.isFollowing && p.followsMe}
      />
      {!p.isMe ? <SendShare friendId={p.id} username={p.username} /> : null}
      {!p.isMe && canCopy.data === true && p.holdings.length > 0 ? (
        <Button
          label="Copy portfolio"
          variant="secondary"
          accessibilityHint={`Buys ${p.username}'s team mix with coins you choose`}
          onPress={() => setCopying(true)}
        />
      ) : null}
      {!p.isMe ? (
        <PortfolioOrderSheet
          source={{ kind: 'copy', userId: p.id, username: p.username }}
          visible={copying}
          onClose={() => setCopying(false)}
        />
      ) : null}
      <View
        style={{
          backgroundColor: c.surface,
          borderRadius: radius.card,
          padding: 16,
          gap: 10,
        }}
      >
        <Text variant="overline" color={c.text3}>
          Portfolio value
        </Text>
        <Coins value={p.totalValue} variant="hero" decimals={2} />
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          <MonoChip
            label="Return"
            value={formatPercent(p.gainPct)}
            color={gainColor}
          />
          <MonoChip label="Rank" value={`#${p.rank}`} />
        </View>
      </View>

      <PerformanceCard
        balance={p.cash}
        invested={p.holdings.reduce((sum, h) => sum + h.value, 0)}
        cost={p.holdings.reduce((sum, h) => sum + h.totalCost, 0)}
        realized={investing}
        userId={p.id}
      />
      <PlayerBadges userId={p.id} />

      <Section title="Teams held">
        <HoldingsRing
          holdings={p.holdings.map((h) => ({
            ...h,
            secondary: secondaryById.get(h.teamId),
          }))}
        />
        {p.holdings.length ? (
          <View style={{ gap: 6 }}>
            {p.holdings.map((holding) => (
              <HoldingRow
                key={holding.teamId}
                holding={holding}
                secondary={secondaryById.get(holding.teamId)}
              />
            ))}
          </View>
        ) : (
          <StateNote empty="No teams held right now." />
        )}
      </Section>

      <Section title="Recent trades">
        {p.recentTrades.length ? (
          <View style={{ gap: 6 }}>
            {p.recentTrades.map((trade) => (
              <TradeRow
                key={trade.id}
                trade={trade}
                secondary={secondaryById.get(trade.teamId)}
              />
            ))}
          </View>
        ) : (
          <StateNote empty="No recent trades to show." />
        )}
      </Section>

      <Section title="Connections">
        <Segmented
          options={CONNECTIONS}
          value={connection}
          onChange={setConnection}
          labels={{
            Followers: `Followers ${p.followers}`,
            Following: `Following ${p.following}`,
          }}
          accessibilityLabel={(o) =>
            `${o}, ${o === 'Followers' ? p.followers : p.following}`
          }
        />
        <StateNote
          loading={list.loading}
          error={list.error}
          onRetry={() => void list.refresh()}
          retrying={list.refreshing}
          stale={list.data !== undefined}
        />
        {list.data?.length ? (
          <View style={{ gap: 4 }}>
            {list.data.map((player) => (
              <PlayerRow
                key={player.userId}
                userId={player.userId}
                username={player.username}
                avatarKey={player.avatarKey}
                detail={player.isMe ? 'You' : undefined}
              />
            ))}
          </View>
        ) : !list.loading && !list.error ? (
          <StateNote empty={`No ${connection.toLowerCase()} yet.`} />
        ) : null}
      </Section>
    </Screen>
  )
}

function SafetyButton({
  label,
  onPress,
  busy,
}: {
  label: string
  onPress: () => void
  busy: boolean
}) {
  const { c } = useTheme()
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: busy, busy }}
      disabled={busy}
      onPress={onPress}
      style={{
        flex: 1,
        minHeight: 44,
        borderRadius: radius.button,
        backgroundColor: c.surface,
        alignItems: 'center',
        justifyContent: 'center',
        opacity: busy ? 0.45 : 1,
      }}
    >
      <Text variant="label" weight="600" color={c.text2}>
        {label}
      </Text>
    </Pressable>
  )
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  const { c } = useTheme()
  return (
    <View style={{ gap: 10 }}>
      <Text variant="overline" color={c.text3}>
        {title}
      </Text>
      {children}
    </View>
  )
}

/** Small label/value pill under the lead number. */
function MonoChip({
  label,
  value,
  color,
}: {
  label: string
  value: string
  color?: string
}) {
  const { c } = useTheme()
  return (
    <View
      accessible
      accessibilityLabel={`${label} ${value}`}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        paddingHorizontal: 10,
        paddingVertical: 5,
        borderRadius: radius.chip,
        backgroundColor: c.bg,
      }}
    >
      <Text variant="overline" color={c.text3}>
        {label}
      </Text>
      <Text variant="mono" color={color ?? c.text}>
        {value}
      </Text>
    </View>
  )
}

function HoldingRow({
  holding,
  secondary,
}: {
  holding: PlayerHolding
  secondary: string | null | undefined
}) {
  const { c } = useTheme()
  const pnl = unrealizedPnl(holding.value, holding.totalCost)
  const pnlColor = pnl.amount > 0 ? c.gain : pnl.amount < 0 ? c.loss : c.text3
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${holding.fullName}, open team`}
      onPress={() =>
        router.push({
          pathname: '/team/[id]',
          params: { id: holding.teamId },
        })
      }
      style={({ pressed }) => ({
        minHeight: 52,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        opacity: pressed ? 0.6 : 1,
      })}
    >
      <TeamTile
        ticker={holding.ticker}
        color={holding.color}
        league={holding.league}
        secondary={secondary}
        size={40}
      />
      <View style={{ flex: 1, gap: 2 }}>
        <Text variant="label" weight="700" numberOfLines={1}>
          {holding.teamName}
        </Text>
        <Text variant="caption" color={c.text3} numberOfLines={1}>
          {formatCoins(holding.quantity)}{' '}
          {holding.quantity === 1 ? 'share' : 'shares'}
        </Text>
      </View>
      <View style={{ alignItems: 'flex-end', gap: 2 }}>
        <Coins
          value={holding.value}
          variant="label"
          weight="700"
          decimals={2}
        />
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Coins
            value={pnl.amount}
            signed
            decimals={2}
            variant="mono"
            color={pnlColor}
          />
          {pnl.percent === null ? null : (
            <Text variant="mono" color={pnlColor}>
              {formatPercent(pnl.percent)}
            </Text>
          )}
        </View>
      </View>
    </Pressable>
  )
}

function TradeRow({
  trade,
  secondary,
}: {
  trade: PlayerTrade
  secondary: string | null | undefined
}) {
  const { c } = useTheme()
  const bought = trade.type === 'BUY'
  return (
    <View
      accessible
      accessibilityLabel={`${bought ? 'Bought' : 'Sold'} ${formatCoins(trade.quantity)} ${trade.teamName} shares, ${timeAgo(trade.createdAt)}`}
      style={{
        minHeight: 52,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
      }}
    >
      <TeamTile
        ticker={trade.ticker}
        color={trade.color}
        league={trade.league}
        secondary={secondary}
        size={40}
      />
      <View style={{ flex: 1, gap: 2 }}>
        <Text variant="label" weight="700" numberOfLines={1}>
          {trade.teamName}
        </Text>
        <Text variant="overline" color={c.text3} numberOfLines={1}>
          {bought ? 'Bought' : 'Sold'} · {timeAgo(trade.createdAt)}
        </Text>
      </View>
      <View style={{ alignItems: 'flex-end', gap: 2 }}>
        <Coins
          value={bought ? -trade.amount : trade.amount}
          signed
          variant="label"
          weight="700"
          decimals={2}
        />
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
          <Text variant="mono" color={c.text3}>
            {formatCoins(trade.quantity)} ×
          </Text>
          <Coins
            value={trade.price}
            decimals={2}
            variant="mono"
            color={c.text3}
          />
        </View>
      </View>
    </View>
  )
}
