import { radius } from '@sporty/brand'
import { Link } from 'expo-router'
import { Pressable, View } from 'react-native'

import { Coins } from '@/components/coin'
import { TeamTile } from '@/components/team-tile'
import { Text } from '@/components/text'
import { Avatar, Segmented, StateNote } from '@/components/ui'
import { knownAvatar } from '@/lib/account'
import {
  type ActivityScope,
  type MarketActivity,
  useMarketActivity,
} from '@/lib/market-activity'
import { timeAgo } from '@/lib/social'
import { useTheme } from '@/theme/theme'

export function ActivityFilters({
  scope,
  onChange,
}: {
  scope: ActivityScope
  onChange: (scope: ActivityScope) => void
}) {
  return (
    <Segmented
      options={['everyone', 'following'] as const}
      value={scope}
      onChange={onChange}
      labels={{ everyone: 'For you', following: 'Following' }}
      accessibilityLabel={(s) =>
        s === 'everyone' ? 'For you activity' : 'Following activity'
      }
    />
  )
}

export function MarketActivityList({
  query,
  scope,
}: {
  query: ReturnType<typeof useMarketActivity>
  scope: ActivityScope
}) {
  return (
    <View style={{ gap: 12 }}>
      <StateNote
        loading={query.loading}
        error={query.error}
        stale={query.data !== undefined}
        onRetry={query.refresh}
        retrying={query.refreshing}
        empty={
          query.data?.items.length === 0
            ? scope === 'following'
              ? 'No recent trades from players you follow. Find someone to follow, or explore For you.'
              : 'No recent trades yet. The next market moves will appear here.'
            : undefined
        }
      />
      {query.data?.items.map((item) => (
        <ActivityCard key={item.id} item={item} />
      ))}
      {scope === 'following' && query.data?.items.length === 0 ? (
        <Link href="/players/search" asChild>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Find players to follow"
            style={{ minHeight: 44, justifyContent: 'center' }}
          >
            <Text variant="label" weight="700">
              Find players →
            </Text>
          </Pressable>
        </Link>
      ) : null}
    </View>
  )
}

function ActivityCard({ item }: { item: MarketActivity }) {
  const { c } = useTheme()
  return (
    <View
      style={{
        borderRadius: radius.card,
        backgroundColor: c.surface,
        padding: 16,
        gap: 14,
      }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <Link
          href={{ pathname: '/players/[id]', params: { id: item.userId } }}
          asChild
        >
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`View ${item.username}'s profile`}
            style={{
              flex: 1,
              flexDirection: 'row',
              alignItems: 'center',
              gap: 10,
              minHeight: 44,
            }}
          >
            <Avatar
              name={item.username}
              avatarKey={knownAvatar(item.avatarKey)}
              size={36}
            />
            <View style={{ flex: 1, gap: 2 }}>
              <Text variant="label" weight="700" numberOfLines={1}>
                {item.username}
              </Text>
              <Text variant="caption" color={c.text3}>
                {timeAgo(item.createdAt)}
              </Text>
            </View>
          </Pressable>
        </Link>
        <Text variant="overline" color={c.text3}>
          {item.type === 'BUY' ? 'Bought' : 'Sold'}
        </Text>
      </View>
      <Link
        href={{ pathname: '/team/[id]', params: { id: item.teamId } }}
        asChild
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`View ${item.teamName}`}
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: 12,
            minHeight: 44,
          }}
        >
          <TeamTile
            ticker={item.ticker}
            color={item.color}
            league={item.league}
            size={38}
          />
          <View style={{ flex: 1, gap: 3 }}>
            <Text variant="label" weight="600" numberOfLines={2}>
              {item.teamName}
            </Text>
            <Text variant="caption" color={c.text2}>
              {item.quantity.toLocaleString()} shares
            </Text>
          </View>
          <Coins
            value={item.amount}
            variant="label"
            weight="700"
            decimals={2}
          />
        </Pressable>
      </Link>
    </View>
  )
}
