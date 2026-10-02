import { formatCoinsText, formatPercent, sportEmoji } from '@sporty/brand'
import { useLocalSearchParams } from 'expo-router'
import { useState } from 'react'
import { Pressable, View } from 'react-native'
import { Coins } from '@/components/coin'
import { Text } from '@/components/text'
import { BackHeader, Screen, Segmented, StateNote } from '@/components/ui'
import { RealizedPnl } from '@/components/realized-pnl'
import {
  type ActivityCursor,
  type ActivityEntry,
  type ActivityKind,
  useActivityPage,
  useSeasonResults,
  useInvestingSummary,
} from '@/lib/investing'
import { useTheme } from '@/theme/theme'

const FILTERS = ['All', 'Trades', 'Season results'] as const
const KINDS: Record<(typeof FILTERS)[number], ActivityKind> = {
  All: 'all',
  Trades: 'trades',
  'Season results': 'seasons',
}

export default function ActivityScreen() {
  const { userId, teamId, kind } = useLocalSearchParams<{
    userId?: string
    teamId?: string
    kind?: string
  }>()
  const { c } = useTheme()
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>(
    kind === 'seasons'
      ? 'Season results'
      : kind === 'trades' || teamId
        ? 'Trades'
        : 'All'
  )
  const [cursors, setCursors] = useState<ActivityCursor[]>([])
  const query = useActivityPage(
    userId,
    KINDS[filter],
    teamId,
    cursors[cursors.length - 1]
  )
  const seasons = useSeasonResults()
  const investing = useInvestingSummary(userId)
  const rows = query.data ?? []
  const last = rows[rows.length - 1]
  return (
    <Screen
      refreshing={query.refreshing}
      onRefresh={() => {
        setCursors([])
        void query.refresh()
        void seasons.refresh()
        void investing.refresh()
      }}
    >
      <BackHeader />
      <Text variant="title">{teamId ? 'Team activity' : 'Activity'}</Text>
      {!teamId ? <RealizedPnl query={investing} /> : null}
      <Segmented
        options={FILTERS}
        value={filter}
        onChange={(value) => {
          setFilter(value)
          setCursors([])
        }}
      />
      {filter === 'Season results' && !teamId ? (
        <View style={{ gap: 10 }}>
          <Text variant="headline">Season winners</Text>
          <StateNote
            loading={seasons.loading}
            error={seasons.error}
            onRetry={() => void seasons.refresh()}
            retrying={seasons.refreshing}
            stale={seasons.data !== undefined}
            empty={
              seasons.data?.length === 0
                ? 'No completed seasons yet.'
                : undefined
            }
          />
          {seasons.data?.map((s) => (
            <View
              key={s.id}
              style={{
                backgroundColor: c.surface,
                borderRadius: 16,
                padding: 14,
                gap: 4,
              }}
            >
              <Text variant="caption" color={c.text3}>
                {sportEmoji(s.sport)} · {s.season_year} season
              </Text>
              <Text variant="label">{s.champion_name}</Text>
              <Text variant="caption" color={c.text2}>
                {formatCoinsText(Number(s.payout_per_share), { decimals: 2 })}{' '}
                paid per winning share
              </Text>
            </View>
          ))}
          <Text variant="headline">Player results</Text>
        </View>
      ) : null}
      <StateNote
        loading={query.loading}
        error={query.error}
        onRetry={() => void query.refresh()}
        retrying={query.refreshing}
        stale={query.data !== undefined}
        empty={
          !query.loading && !query.error && rows.length === 0
            ? 'No activity here yet.'
            : undefined
        }
      />
      {rows.map((entry) => (
        <Entry key={entry.id} entry={entry} />
      ))}
      <View style={{ flexDirection: 'row', gap: 12 }}>
        {cursors.length ? (
          <PageButton
            label="Newer"
            onPress={() => setCursors(cursors.slice(0, -1))}
          />
        ) : null}
        {rows.length === 30 && last ? (
          <PageButton
            label="Older"
            onPress={() =>
              setCursors([...cursors, { at: last.created_at, id: last.id }])
            }
          />
        ) : null}
      </View>
    </Screen>
  )
}

function Entry({ entry: t }: { entry: ActivityEntry }) {
  const { c } = useTheme()
  const [expanded, setExpanded] = useState(false)
  const season = ['CHAMPIONSHIP', 'EXPIRY', 'SEASON_PAYOUT'].includes(t.type)
  const label = t.fresh_start
    ? 'Fresh start'
    : ((
        {
          BUY: 'Bought',
          SELL: 'Sold',
          CHAMPIONSHIP: 'Season payout',
          EXPIRY: 'Shares retired',
          SEASON_PAYOUT: 'Season payout',
          DEPOSIT: 'Coins added',
          BONUS: 'Reward',
          WITHDRAWAL: 'Coins used',
        } as Record<string, string>
      )[t.type] ?? 'Activity')
  const color =
    t.realized_pnl === null
      ? c.text2
      : t.realized_pnl > 0
        ? c.gain
        : t.realized_pnl < 0
          ? c.loss
          : c.text2
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${label} ${t.team_name ?? ''}, ${expanded ? 'hide' : 'show'} details`}
      accessibilityState={{ expanded }}
      onPress={() => setExpanded(!expanded)}
      style={{
        backgroundColor: c.surface,
        borderRadius: 16,
        padding: 16,
        gap: 8,
      }}
    >
      <View
        style={{
          flexDirection: 'row',
          justifyContent: 'space-between',
          gap: 10,
        }}
      >
        <Text variant="label" style={{ flex: 1 }}>
          {label}
          {t.team_name ? ` · ${t.team_name}` : ''}
        </Text>
        {!season ? (
          <Coins value={t.amount} signed decimals={2} variant="label" />
        ) : null}
      </View>
      <Text variant="caption" color={c.text3}>
        {new Date(t.created_at).toLocaleString()} · {t.status.toLowerCase()}
      </Text>
      {t.quantity !== null ? (
        <Text variant="caption" color={c.text2}>
          {season ? 'Owned ' : ''}
          {t.quantity} shares
          {t.price_per_share !== null
            ? ` × ${formatCoinsText(t.price_per_share, { decimals: 2 })}`
            : ''}
          {season ? ' · settled' : ''}
        </Text>
      ) : null}
      {season ? (
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 8,
          }}
        >
          <Text variant="caption" color={c.text3}>
            Total payout
          </Text>
          <Coins value={t.amount} decimals={2} variant="label" />
        </View>
      ) : null}
      {t.type === 'SELL' || season ? (
        <View style={{ gap: 4 }}>
          <Text variant="caption" color={c.text3}>
            {season ? 'Net return' : 'Realized P&L'}
          </Text>
          {t.realized_pnl === null ? (
            <Text variant="caption" color={c.text3}>
              Unavailable · historical cost basis not recorded
            </Text>
          ) : (
            <View
              style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}
            >
              <Coins
                value={t.realized_pnl}
                signed
                decimals={2}
                variant="label"
                color={color}
              />
              <Text variant="caption" color={color}>
                (
                {t.cost_basis && t.cost_basis > 0
                  ? formatPercent((t.realized_pnl / t.cost_basis) * 100)
                  : '—'}
                )
              </Text>
            </View>
          )}
          {t.champion_name ? (
            <Text variant="caption" color={c.text2}>
              {t.season_year} winner · {t.champion_name}
            </Text>
          ) : null}
        </View>
      ) : null}
      {expanded ? (
        <View style={{ gap: 4 }}>
          {t.cost_basis !== null ? (
            <Text variant="caption" color={c.text2}>
              Cost basis · {formatCoinsText(t.cost_basis, { decimals: 2 })}
            </Text>
          ) : null}
          <Text variant="caption" color={c.text2}>
            Fee · {formatCoinsText(t.fee, { decimals: 2 })}
          </Text>
          <Text variant="caption" color={c.text2}>
            Balance after · {formatCoinsText(t.balance_after, { decimals: 2 })}
          </Text>
        </View>
      ) : null}
    </Pressable>
  )
}

function PageButton({
  label,
  onPress,
}: {
  label: string
  onPress: () => void
}) {
  const { c } = useTheme()
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={{
        flex: 1,
        minHeight: 48,
        backgroundColor: c.surface,
        borderRadius: 16,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Text variant="label">{label}</Text>
    </Pressable>
  )
}
