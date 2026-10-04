import { formatCoinsText, formatPercent, radius } from '@sporty/brand'
import { Link, router } from 'expo-router'
import { useState } from 'react'
import { ActivityIndicator, Pressable, View } from 'react-native'

import { Coins } from '@/components/coin'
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
  FilterChips,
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
import { useTheme } from '@/theme/theme'
import { GuestGate } from '@/components/guest-gate'
import { useAuth } from '@/lib/auth'

const LIMIT = 50
const PERIODS = ['Day', 'Week', 'Month', 'All time'] as const
const SCOPES = ['Everyone', 'Friends'] as const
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
      detail="Create an account to see where you stand against other players and climb the weekly leaderboard."
      returnTo="/ranks"
    />
  )
}

function RanksScreen() {
  const { c, mode } = useTheme()
  const [periodLabel, setPeriodLabel] = useState<PeriodLabel>('Week')
  const [scopeLabel, setScopeLabel] =
    useState<(typeof SCOPES)[number]>('Everyone')
  const period = PERIOD[periodLabel]
  const scope: Scope = scopeLabel === 'Friends' ? 'following' : 'everyone'
  const board = useLeaderboard(period, scope, LIMIT)
  const card = useShareCard()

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
  const followsNobody =
    scope === 'following' && !!board.data && rows.every((r) => r.isMe)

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
    <Screen refreshing={board.refreshing} onRefresh={board.refresh}>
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
        <IconButton
          icon="search"
          label="Find players"
          onPress={() => router.push('/players/search')}
        />
      </View>

      <Segmented
        options={PERIODS}
        value={periodLabel}
        onChange={setPeriodLabel}
      />
      <FilterChips
        options={SCOPES}
        value={scopeLabel}
        onChange={setScopeLabel}
      />
      <Text variant="caption" color={c.text3}>
        {allTime
          ? 'Total value: available plus invested, at today’s prices.'
          : `Ranked by return ${PERIOD_PHRASE[periodLabel]}.`}
      </Text>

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

      {level && !followsNobody && !board.loading ? (
        <StateNote
          empty={
            allTime
              ? 'The leading players are tied right now.'
              : `The leading players are tied ${PERIOD_PHRASE[periodLabel]}.`
          }
        />
      ) : null}

      {top.length >= 3 && !level && !followsNobody ? (
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 10 }}>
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
                    borderTopLeftRadius: 14,
                    borderTopRightRadius: 14,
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

      {!followsNobody ? (
        <View>
          {(level || top.length < 3 ? top : top.slice(3)).map((p) => (
            <Link
              key={p.userId}
              href={{ pathname: '/players/[id]', params: { id: p.userId } }}
              asChild
            >
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Rank ${p.rank}, ${p.username}${p.isMe ? ', you' : ''}`}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 12,
                  minHeight: 48,
                  paddingVertical: 10,
                  paddingHorizontal: p.isMe ? 10 : 0,
                  marginHorizontal: p.isMe ? -10 : 0,
                  borderRadius: p.isMe ? 14 : 0,
                  backgroundColor: p.isMe ? c.trophySoft : 'transparent',
                  borderBottomWidth: p.isMe ? 0 : 1,
                  borderBottomColor: c.line,
                }}
              >
                <Text variant="mono" color={c.text3} style={{ width: 32 }}>
                  {p.rank}
                </Text>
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
                    color={gainColor(p)}
                    style={{ minWidth: 72, textAlign: 'right' }}
                  >
                    {formatPercent(p.gainPct)}
                  </Text>
                )}
              </Pressable>
            </Link>
          ))}
        </View>
      ) : null}

      {me ? (
        <View
          style={{
            borderRadius: radius.card - 2,
            backgroundColor: mode === 'light' ? INK : c.surface,
            padding: 16,
            flexDirection: 'row',
            alignItems: 'center',
            gap: 12,
          }}
        >
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`You, rank ${me.rank}. Open your profile`}
            onPress={() => openPlayer(me.userId)}
            style={{
              flex: 1,
              flexDirection: 'row',
              alignItems: 'center',
              gap: 12,
              minHeight: 44,
            }}
          >
            <Text variant="mono" color={c.trophy}>
              #{me.rank}
            </Text>
            <View style={{ flex: 1 }}>
              <Text variant="label" weight="700" color="#FFFFFF">
                You
              </Text>
              <Coins
                value={me.totalValue}
                variant="caption"
                color="#B4B9C6"
                coinColor="#FFFFFF"
                decimals={2}
              />
            </View>
            <Text
              variant="mono"
              color={me.gainPct >= 0 ? '#7FE38A' : '#FF7A66'}
            >
              {formatPercent(me.gainPct)}
            </Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Share your rank"
            onPress={shareRank}
            disabled={card.sharing}
            style={{
              width: 44,
              height: 44,
              borderRadius: 22,
              backgroundColor: 'rgba(255,255,255,0.12)',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            {card.sharing ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <Icon name="share" size={18} color="#FFFFFF" />
            )}
          </Pressable>
        </View>
      ) : null}

      {me ? (
        <ShareCard cardRef={card.ref} background={INK}>
          <Text variant="overline" color="#FFD23F">
            {scope === 'following' ? 'Among friends' : 'Leaderboard'} ·{' '}
            {PERIOD_PHRASE[periodLabel]}
          </Text>
          <CardHeadline>#{me.rank}</CardHeadline>
          {allTime ? (
            <Coins
              value={me.totalValue}
              variant="title"
              color="#FFFFFF"
              coinColor="#FFFFFF"
              decimals={0}
            />
          ) : (
            <Text
              variant="title"
              weight="800"
              color={me.gainPct >= 0 ? '#7FE38A' : '#FF7A66'}
            >
              {formatPercent(me.gainPct)}
            </Text>
          )}
          <Text variant="body" color="#B4B9C6">
            {me.username} on Sporty Stocks
          </Text>
        </ShareCard>
      ) : null}
    </Screen>
  )
}
