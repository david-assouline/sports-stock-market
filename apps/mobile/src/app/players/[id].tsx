import {
  formatCoins,
  formatCoinsText,
  formatPercent,
  radius,
  sportEmoji,
} from '@sporty/brand'
import { router, useLocalSearchParams } from 'expo-router'
import { useState, type ReactNode } from 'react'
import { Alert, Pressable, View } from 'react-native'

import { PlayerBadges } from '@/components/player-badges'
import { Coins } from '@/components/coin'
import { ActivityLinks } from '@/components/activity-links'
import { RealizedPnl } from '@/components/realized-pnl'
import { FollowButton, PlayerRow } from '@/components/player-row'
import { Text } from '@/components/text'
import { UnrealizedPnl } from '@/components/unrealized-pnl'
import {
  Avatar,
  BackHeader,
  Screen,
  Segmented,
  StateNote,
} from '@/components/ui'
import {
  blockPlayer,
  timeAgo,
  unblockPlayer,
  useFollowList,
  usePlayerProfile,
} from '@/lib/social'
import { useTheme } from '@/theme/theme'
import { useInvestingSummary } from '@/lib/investing'

const CONNECTIONS = ['Followers', 'Following'] as const

export default function PlayerScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const { c } = useTheme()
  const profile = usePlayerProfile(id)
  const investing = useInvestingSummary(id)
  const p = profile.data
  const [connection, setConnection] =
    useState<(typeof CONNECTIONS)[number]>('Followers')
  const list = useFollowList(
    p?.id,
    connection === 'Followers' ? 'followers' : 'following'
  )
  const [safetyBusy, setSafetyBusy] = useState(false)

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

  const gainColor = p.gainPct >= 0 ? c.gain : c.loss

  return (
    <Screen
      refreshing={profile.refreshing || investing.refreshing}
      onRefresh={() => Promise.all([profile.refresh(), investing.refresh()])}
    >
      <BackHeader />
      {profile.error ? (
        <StateNote
          error={profile.error}
          stale
          onRetry={profile.refresh}
          retrying={profile.refreshing}
        />
      ) : null}
      <View style={{ alignItems: 'center', gap: 8 }}>
        <Avatar name={p.username} avatarKey={p.avatarKey} size={76} />
        <Text variant="title" weight="800">
          {p.isMe ? `${p.username} (you)` : p.username}
        </Text>
        <Text variant="caption" color={c.text3}>
          Joined{' '}
          {new Date(p.joinedAt).toLocaleDateString('en-US', {
            month: 'short',
            year: 'numeric',
          })}
        </Text>
        {p.followsMe ? (
          <Text variant="caption" color={c.text2}>
            Follows you
          </Text>
        ) : null}
      </View>

      {!p.isMe ? (
        <FollowButton
          userId={p.id}
          username={p.username}
          following={p.isFollowing}
          wide
        />
      ) : null}
      {!p.isMe ? (
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <SafetyButton
            label="Report"
            onPress={() =>
              router.push({
                pathname: '/players/report',
                params: { id: p.id, username: p.username },
              })
            }
            busy={false}
          />
          <SafetyButton
            label="Block"
            onPress={confirmBlock}
            busy={safetyBusy}
          />
        </View>
      ) : null}

      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Stat label="Rank" value={`#${p.rank}`} />
        <Stat
          label="Return"
          value={formatPercent(p.gainPct)}
          color={gainColor}
        />
        <Stat label="Portfolio" coins={p.totalValue} />
      </View>

      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Stat label="SC balance" coins={p.cash} />
        <Stat
          label="In teams"
          coins={p.holdings.reduce(
            (total, holding) => total + holding.value,
            0
          )}
        />
      </View>

      <UnrealizedPnl
        value={p.holdings.reduce((sum, h) => sum + h.value, 0)}
        cost={p.holdings.reduce((sum, h) => sum + h.totalCost, 0)}
      />

      <RealizedPnl query={investing} />
      <ActivityLinks userId={p.id} />
      <PlayerBadges userId={p.id} />

      <Section title="Teams held">
        {p.holdings.length ? (
          <View style={{ gap: 4 }}>
            {p.holdings.map((holding) => (
              <Pressable
                key={holding.teamId}
                accessibilityRole="button"
                accessibilityLabel={`${holding.fullName}, open team`}
                onPress={() =>
                  router.push({
                    pathname: '/team/[id]',
                    params: { id: holding.teamId },
                  })
                }
                style={{
                  minHeight: 50,
                  paddingVertical: 8,
                  flexDirection: 'row',
                  alignItems: 'center',
                  borderBottomWidth: 1,
                  borderBottomColor: c.line,
                }}
              >
                <View
                  style={{
                    width: 36,
                    height: 36,
                    borderRadius: 10,
                    backgroundColor: holding.color,
                    alignItems: 'center',
                    justifyContent: 'center',
                    marginRight: 10,
                  }}
                >
                  <Text variant="caption" weight="800" color="#FFFFFF">
                    {holding.ticker.slice(0, 3)}
                  </Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text variant="label" weight="600" numberOfLines={1}>
                    {holding.teamName}
                  </Text>
                  <Text variant="caption" color={c.text3}>
                    {sportEmoji(holding.league)} ·{' '}
                    {formatCoins(holding.quantity)} shares
                  </Text>
                  <Text variant="caption" color={c.text3}>
                    Avg cost{' '}
                    {formatCoinsText(holding.averageCost, { decimals: 2 })}
                  </Text>
                  <Text variant="caption" color={c.text3}>
                    Total cost{' '}
                    {formatCoinsText(holding.totalCost, { decimals: 2 })}
                  </Text>
                </View>
                <View style={{ alignItems: 'flex-end', gap: 4 }}>
                  <Coins value={holding.value} variant="label" decimals={2} />
                  <UnrealizedPnl
                    value={holding.value}
                    cost={holding.totalCost}
                    compact
                  />
                  <Text variant="caption" color={c.text3}>
                    {formatCoinsText(holding.price, { decimals: 2 })}/share
                  </Text>
                </View>
              </Pressable>
            ))}
          </View>
        ) : (
          <StateNote empty="No teams held right now." />
        )}
      </Section>

      <Section title="Recent trades">
        {p.recentTrades.length ? (
          <View style={{ gap: 4 }}>
            {p.recentTrades.map((trade) => (
              <View
                key={trade.id}
                style={{
                  minHeight: 48,
                  paddingVertical: 8,
                  flexDirection: 'row',
                  alignItems: 'center',
                  borderBottomWidth: 1,
                  borderBottomColor: c.line,
                }}
              >
                <View style={{ flex: 1 }}>
                  <Text variant="label" weight="600">
                    {trade.type === 'BUY' ? 'Bought' : 'Sold'} {trade.teamName}
                  </Text>
                  <Text variant="caption" color={c.text3}>
                    {formatCoins(trade.quantity)} shares ·{' '}
                    {timeAgo(trade.createdAt)}
                  </Text>
                  <Text variant="caption" color={c.text3}>
                    {sportEmoji(trade.league)} ·{' '}
                    {formatCoinsText(trade.price, { decimals: 2 })}/share
                  </Text>
                </View>
                <Coins value={trade.amount} variant="label" decimals={2} />
              </View>
            ))}
          </View>
        ) : (
          <StateNote empty="No recent trades to show." />
        )}
      </Section>

      <Section title={`${p.followers} followers · ${p.following} following`}>
        <Segmented
          options={CONNECTIONS}
          value={connection}
          onChange={setConnection}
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
  return (
    <View style={{ gap: 10 }}>
      <Text variant="headline">{title}</Text>
      {children}
    </View>
  )
}

function Stat({
  label,
  value,
  coins,
  color,
}: {
  label: string
  value?: string
  coins?: number
  color?: string
}) {
  const { c } = useTheme()
  return (
    <View
      style={{
        flex: 1,
        minHeight: 78,
        padding: 12,
        borderRadius: radius.card - 2,
        backgroundColor: c.surface,
        gap: 4,
      }}
    >
      <Text variant="caption" color={c.text3}>
        {label}
      </Text>
      {coins === undefined ? (
        <Text variant="label" weight="800" color={color} numberOfLines={1}>
          {value}
        </Text>
      ) : (
        <Coins value={coins} variant="label" weight="800" decimals={2} />
      )}
    </View>
  )
}
