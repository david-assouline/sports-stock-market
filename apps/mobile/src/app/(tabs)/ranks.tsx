import { formatCoinsText, formatPercent, palette, radius } from '@sporty/brand'
import { Link, router } from 'expo-router'
import { useRef, useState } from 'react'
import {
  ActivityIndicator,
  Pressable,
  useWindowDimensions,
  View,
  type LayoutChangeEvent,
} from 'react-native'

import { Coins } from '@/components/coin'
import { useTabBarClearance } from '@/components/floating-tab-bar'
import { Icon } from '@/components/icon'
import {
  CardHeadline,
  INK,
  ShareCard,
  useShareCard,
} from '@/components/share-card'
import { Text } from '@/components/text'
import {
  Avatar,
  IconButton,
  Screen,
  Segmented,
  StateNote,
} from '@/components/ui'
import {
  useLeaderboard,
  type LeaderRow,
  type Period,
  type Scope,
} from '@/lib/social'
import { Button } from '@/components/form'
import { PortfolioOrderSheet } from '@/components/portfolio-order-sheet'
import { useCanCopyPortfolio } from '@/lib/portfolio-order-rpc'
import { useTheme } from '@/theme/theme'
import { GuestGate } from '@/components/guest-gate'
import { GroupsRow } from '@/components/groups-row'
import { HeadToHeadCard } from '@/components/head-to-head'
import { TeamTile } from '@/components/team-tile'
import { useAuth } from '@/lib/auth'

const LIMIT = 50
const PERIODS = ['Day', 'Week', 'Month', 'All time'] as const
type PeriodLabel = (typeof PERIODS)[number]

const PERIOD: Record<PeriodLabel, Period> = {
  Day: 'day',
  Week: 'week',
  Month: 'month',
  'All time': 'all',
}
const PERIOD_PHRASE: Record<PeriodLabel, string> = {
  Day: 'today',
  Week: 'this week',
  Month: 'this month',
  'All time': 'all time',
}

export default function RanksRoute() {
  const { session } = useAuth()
  if (session) return <RanksScreen />
  return (
    <GuestGate
      title="Ranks"
      icon="ranks"
      detail="Create a free account to join the leaderboard."
      returnTo="/ranks"
    />
  )
}

function RanksScreen() {
  const { c } = useTheme()
  const [periodLabel, setPeriodLabel] = useState<PeriodLabel>('Week')
  const [friends, setFriends] = useState(false)
  const period = PERIOD[periodLabel]
  const scope: Scope = friends ? 'following' : 'everyone'
  const board = useLeaderboard(period, scope, LIMIT)
  const card = useShareCard('rank')

  const rows = board.data ?? []
  const top = rows.filter((r) => r.rank <= LIMIT)
  const me = rows.find((r) => r.isMe)
  const allTime = period === 'all'
  const metric = (r: LeaderRow) => (allTime ? r.totalValue : r.gainPct)
  const podium = [top[1], top[0], top[2]]
  const heights = [80, 110, 64]
  // Podium order: index 1 of `podium` is first place. Ties share a rank number,
  // so styling goes by position, not rank.
  const isFirst = (i: number) => i === 1
  // Right after a fresh start (or a new period) everyone is level; a podium of
  // ties means nothing.
  const level =
    top.length > 0 &&
    top.slice(0, 3).every((r) => metric(r) === metric(top[0] as LeaderRow))
  const listRows = level || top.length < 3 ? top : top.slice(3)
  const followsNobody =
    scope === 'following' && !!board.data && rows.every((r) => r.isMe)
  const showPodium = top.length >= 3 && !level && !followsNobody
  // The podium already shows you, so the rank card and pinned row step aside.
  const meOnPodium = showPodium && top.slice(0, 3).some((r) => r.isMe)

  // Pin your row above the tab bar while it isn't on screen: ranked below the
  // list, or scrolled off it.
  const { height: windowHeight } = useWindowDimensions()
  const clearance = useTabBarClearance()
  const scrollY = useRef(0)
  const listY = useRef(0)
  const myRow = useRef<{ y: number; h: number } | undefined>(undefined)
  const [myRowSeen, setMyRowSeen] = useState(false)
  const checkMyRow = () => {
    const row = myRow.current
    if (!row) return
    const top = listY.current + row.y - scrollY.current
    // The bar's top edge sits 20pt inside the clearance.
    setMyRowSeen(top >= 0 && top + row.h <= windowHeight - clearance + 20)
  }
  const listed = listRows.some((r) => r.isMe)
  const pinned =
    me && !meOnPodium && !followsNobody && (!listed || !myRowSeen)
      ? me
      : undefined

  // This board's #1, unless that's you. House accounts and blocked players
  // can't be copied, so the server decides whether to offer it.
  const first = rows[0]
  const leader =
    level || !first || first.isMe || !(metric(first) > 0) ? undefined : first
  const canCopy = useCanCopyPortfolio(leader?.userId)
  const canCopyLeader = canCopy.data === true
  const [copying, setCopying] = useState(false)

  const gainColor = (r: LeaderRow) =>
    r.gainPct > 0 ? c.gain : r.gainPct < 0 ? c.loss : c.text3
  const openPlayer = (id: string) =>
    router.push({ pathname: '/players/[id]', params: { id } })

  const shareRank = () => {
    if (!me) return
    const where = scope === 'following' ? 'among friends' : 'on Sporty Stocks'
    card.share(
      allTime
        ? `I'm #${me.rank} ${where} with ${formatCoinsText(me.totalValue, { decimals: 0 })}. sportystocks.com`
        : `I'm #${me.rank} ${where} ${PERIOD_PHRASE[periodLabel]} (${formatPercent(me.gainPct)}). sportystocks.com`
    )
  }

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <Screen
        // Only a refetch of a board already on screen shows the pull spinner;
        // a new board's first load would push the filter row under the header.
        refreshing={board.refreshing && !board.loading}
        onRefresh={board.refresh}
        onScroll={(e) => {
          scrollY.current = e.nativeEvent.contentOffset.y
          checkMyRow()
        }}
      >
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <Text variant="title" weight="800">
            Ranks
          </Text>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            {me && meOnPodium ? (
              <IconButton
                icon="share"
                label="Share your rank"
                onPress={shareRank}
              />
            ) : null}
            <IconButton
              icon="search"
              label="Find players"
              onPress={() => router.push('/players/search')}
            />
          </View>
        </View>

        <GroupsRow />
        <HeadToHeadCard />

        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <View style={{ flex: 1 }}>
            <Segmented
              options={PERIODS}
              value={periodLabel}
              onChange={setPeriodLabel}
            />
          </View>
          <Pressable
            accessibilityRole="switch"
            accessibilityLabel="Friends only"
            accessibilityState={{ checked: friends }}
            onPress={() => setFriends((on) => !on)}
            style={{
              minHeight: 48,
              paddingHorizontal: 14,
              justifyContent: 'center',
              borderRadius: radius.pill,
              backgroundColor: friends ? c.ink : c.surface,
            }}
          >
            <Text
              variant="label"
              weight="600"
              color={friends ? c.onInk : c.text}
            >
              Friends
            </Text>
          </Pressable>
        </View>

        {me && !meOnPodium && !followsNobody ? (
          <View
            style={{
              backgroundColor: c.surface,
              borderRadius: radius.card,
              padding: 16,
              gap: 10,
            }}
          >
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 8,
              }}
            >
              <Text variant="overline" color={c.text3}>
                Your rank · {PERIOD_PHRASE[periodLabel]}
              </Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Share your rank"
                accessibilityState={{
                  disabled: card.sharing,
                  busy: card.sharing,
                }}
                onPress={shareRank}
                disabled={card.sharing}
                hitSlop={4}
                style={{
                  width: 40,
                  height: 40,
                  borderRadius: radius.pill,
                  backgroundColor: c.bg,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                {card.sharing ? (
                  <ActivityIndicator color={c.text} />
                ) : (
                  <Icon name="share" size={18} color={c.text} />
                )}
              </Pressable>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`You, rank ${me.rank}. Open your profile`}
              onPress={() => openPlayer(me.userId)}
              style={({ pressed }) => ({
                flexDirection: 'row',
                alignItems: 'flex-end',
                justifyContent: 'space-between',
                gap: 12,
                opacity: pressed ? 0.6 : 1,
              })}
            >
              <Text variant="hero" weight="800">
                #{me.rank}
              </Text>
              <View
                style={{ alignItems: 'flex-end', gap: 2, paddingBottom: 6 }}
              >
                {allTime ? (
                  <Coins
                    value={me.totalValue}
                    variant="headline"
                    weight="800"
                    decimals={0}
                  />
                ) : (
                  <Text variant="headline" weight="800" color={gainColor(me)}>
                    {formatPercent(me.gainPct)}
                  </Text>
                )}
                <Text variant="overline" color={c.text3}>
                  {allTime ? 'Total value' : 'Return'}
                </Text>
              </View>
            </Pressable>
          </View>
        ) : null}

        <StateNote
          loading={board.loading}
          error={board.error}
          onRetry={() => void board.refresh()}
          retrying={board.refreshing}
          stale={board.data !== undefined}
        />

        {followsNobody ? (
          <View
            style={{
              borderRadius: radius.card,
              backgroundColor: c.surface,
              padding: 18,
              gap: 14,
              alignItems: 'center',
            }}
          >
            <Text variant="body" color={c.text2} align="center">
              Follow players to see them here.
            </Text>
            <Pressable
              accessibilityRole="button"
              onPress={() => router.push('/players/search')}
              style={{
                minHeight: 44,
                paddingHorizontal: 20,
                borderRadius: radius.pill,
                backgroundColor: c.ink,
                flexDirection: 'row',
                alignItems: 'center',
                gap: 8,
              }}
            >
              <Icon name="search" size={16} color={c.onInk} />
              <Text variant="label" weight="700" color={c.onInk}>
                Find players
              </Text>
            </Pressable>
          </View>
        ) : null}

        {scope === 'everyone' &&
        !board.loading &&
        !board.error &&
        board.data !== undefined &&
        rows.length === 0 ? (
          <StateNote empty="No players on the board yet." />
        ) : null}

        {level && !followsNobody && !board.loading ? (
          <StateNote
            empty={
              allTime
                ? 'The leading players are tied right now.'
                : `The leading players are tied ${PERIOD_PHRASE[periodLabel]}.`
            }
          />
        ) : null}

        {leader && canCopyLeader ? (
          <Button
            label={`Copy ${leader.username}'s portfolio`}
            variant="secondary"
            accessibilityHint={`Buys the #${leader.rank} player's team mix with coins you choose`}
            onPress={() => setCopying(true)}
          />
        ) : null}
        {leader ? (
          <PortfolioOrderSheet
            source={{
              kind: 'copy',
              userId: leader.userId,
              username: leader.username,
            }}
            visible={copying}
            onClose={() => setCopying(false)}
          />
        ) : null}

        {showPodium ? (
          <View
            style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 10 }}
          >
            {podium.map((p, i) =>
              p ? (
                <Pressable
                  key={p.userId}
                  accessibilityRole="button"
                  accessibilityLabel={`Rank ${p.rank}, ${p.username}${p.isMe ? ', you' : ''}`}
                  onPress={() => openPlayer(p.userId)}
                  style={{ flex: 1, alignItems: 'center', gap: 6 }}
                >
                  <Avatar
                    name={p.username}
                    avatarKey={p.avatarKey}
                    userId={p.userId}
                    size={48}
                    ring={isFirst(i)}
                  />
                  <Text
                    variant="caption"
                    weight={p.isMe ? '800' : '600'}
                    numberOfLines={1}
                  >
                    {p.isMe ? 'You' : p.username}
                  </Text>
                  <View
                    style={{
                      width: '100%',
                      height: heights[i],
                      borderTopLeftRadius: radius.button,
                      borderTopRightRadius: radius.button,
                      backgroundColor: isFirst(i) ? c.trophy : c.surface,
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: 2,
                    }}
                  >
                    <Text
                      variant="headline"
                      weight="800"
                      color={isFirst(i) ? c.onTrophy : c.text}
                    >
                      {p.rank}
                    </Text>
                    {allTime ? (
                      <Coins
                        value={p.totalValue}
                        variant="mono"
                        decimals={0}
                        color={isFirst(i) ? c.onTrophy : c.text}
                        coinColor={isFirst(i) ? c.onTrophy : undefined}
                      />
                    ) : (
                      <Text
                        variant="mono"
                        color={isFirst(i) ? c.onTrophy : gainColor(p)}
                      >
                        {formatPercent(p.gainPct)}
                      </Text>
                    )}
                  </View>
                </Pressable>
              ) : null
            )}
          </View>
        ) : null}

        {!followsNobody && listRows.length > 0 ? (
          <View
            style={{ gap: 4 }}
            onLayout={(e) => {
              listY.current = e.nativeEvent.layout.y
              checkMyRow()
            }}
          >
            <View
              style={{
                flexDirection: 'row',
                justifyContent: 'space-between',
                paddingBottom: 4,
              }}
            >
              <Text variant="overline" color={c.text3}>
                Player
              </Text>
              <Text variant="overline" color={c.text3}>
                {allTime ? 'Total value' : 'Return'} ·{' '}
                {PERIOD_PHRASE[periodLabel]}
              </Text>
            </View>
            {listRows.map((p) => (
              <RankRow
                key={p.userId}
                p={p}
                allTime={allTime}
                valueColor={gainColor(p)}
                onLayout={
                  p.isMe
                    ? (e) => {
                        const { y, height } = e.nativeEvent.layout
                        myRow.current = { y, h: height }
                        checkMyRow()
                      }
                    : undefined
                }
              />
            ))}
          </View>
        ) : null}

        {me ? (
          <ShareCard cardRef={card.ref} background={INK}>
            <Text variant="overline" color={palette.dark.trophy}>
              {scope === 'following' ? 'Among friends' : 'Leaderboard'} ·{' '}
              {PERIOD_PHRASE[periodLabel]}
            </Text>
            <CardHeadline>#{me.rank}</CardHeadline>
            {allTime ? (
              <Coins
                value={me.totalValue}
                variant="title"
                color={palette.dark.text}
                coinColor={palette.dark.coin}
                decimals={0}
              />
            ) : (
              <Text
                variant="title"
                weight="800"
                color={
                  me.gainPct > 0
                    ? palette.dark.gain
                    : me.gainPct < 0
                      ? palette.dark.loss
                      : palette.dark.text
                }
              >
                {formatPercent(me.gainPct)}
              </Text>
            )}
            <Text variant="body" color={palette.dark.text2}>
              {me.username} on Sporty Stocks
            </Text>
          </ShareCard>
        ) : null}
        {/* Room to scroll the last rows out from under the pinned row. */}
        {pinned ? <View style={{ height: 52 }} /> : null}
      </Screen>
      {pinned ? (
        <View
          style={{
            position: 'absolute',
            left: 12,
            right: 12,
            bottom: clearance - 12,
          }}
        >
          <RankRow
            p={pinned}
            allTime={allTime}
            valueColor={gainColor(pinned)}
            pinned
          />
        </View>
      ) : null}
    </View>
  )
}

/** One board row. The pinned copy of your row floats above the tab bar. */
function RankRow({
  p,
  allTime,
  valueColor,
  pinned,
  onLayout,
}: {
  p: LeaderRow
  allTime: boolean
  valueColor: string
  pinned?: boolean
  onLayout?: (e: LayoutChangeEvent) => void
}) {
  const { c } = useTheme()
  const team = p.topTeam
  return (
    <Link
      href={{ pathname: '/players/[id]', params: { id: p.userId } }}
      asChild
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Rank ${p.rank}, ${p.username}${p.isMe ? ', you' : ''}`}
        onLayout={onLayout}
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: 12,
          minHeight: 52,
          paddingVertical: 8,
          paddingHorizontal: 10,
          marginHorizontal: pinned ? 0 : -10,
          borderRadius: radius.button,
          backgroundColor: p.isMe ? c.surface : 'transparent',
          borderWidth: pinned ? 1 : 0,
          borderColor: c.line,
        }}
      >
        <Text variant="mono" color={c.text3} style={{ width: 28 }}>
          {p.rank}
        </Text>
        {team ? (
          <TeamTile
            ticker={team.ticker}
            color={team.color}
            league={team.league}
            secondary={team.secondaryColor}
            size={32}
          />
        ) : (
          <Avatar
            name={p.username}
            avatarKey={p.avatarKey}
            userId={p.userId}
            size={32}
          />
        )}
        <Text
          variant="label"
          weight={p.isMe ? '700' : '600'}
          style={{ flex: 1 }}
          numberOfLines={1}
        >
          {p.isMe ? `${p.username} (you)` : p.username}
        </Text>
        {allTime ? (
          <Coins value={p.totalValue} variant="label" decimals={0} />
        ) : (
          <Text
            variant="mono"
            color={valueColor}
            style={{ minWidth: 72, textAlign: 'right' }}
          >
            {formatPercent(p.gainPct)}
          </Text>
        )}
      </Pressable>
    </Link>
  )
}
