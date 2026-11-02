import { formatPercent, radius, sportEmoji } from '@sporty/brand'
import { router, useLocalSearchParams } from 'expo-router'
import { useMemo, useState } from 'react'
import { Pressable, View } from 'react-native'
import { Coin, Coins } from '@/components/coin'
import { TeamTile } from '@/components/team-tile'
import { Text } from '@/components/text'
import { BackHeader, Screen, Segmented, StateNote } from '@/components/ui'
import { RealizedPnl } from '@/components/realized-pnl'
import {
  type ActivityCursor,
  type ActivityEntry,
  type ActivityKind,
  type SeasonResult,
  useActivityPage,
  useSeasonResults,
  useInvestingSummary,
} from '@/lib/investing'
import { useMarket, type MarketTeam } from '@/lib/queries'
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
  const lookup = useTeamLookup()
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
            <SeasonWinner key={s.id} season={s} lookup={lookup} />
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
        <Entry key={entry.id} entry={entry} lookup={lookup} />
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

/** "Just now", "12m ago", "2h ago", "3d ago", then "Oct 2" (year if not this year). */
function relativeTime(iso: string, now = Date.now()): string {
  const at = new Date(iso)
  const mins = Math.floor((now - at.getTime()) / 60_000)
  if (mins < 1) return 'Just now'
  if (mins < 60) return `${mins}m ago`
  if (mins < 24 * 60) return `${Math.floor(mins / 60)}h ago`
  if (mins < 7 * 24 * 60) return `${Math.floor(mins / (24 * 60))}d ago`
  return at.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year:
      at.getFullYear() === new Date(now).getFullYear() ? undefined : 'numeric',
  })
}

function initials(name: string): string {
  return name
    .split(' ')
    .map((w) => w[0])
    .join('')
    .slice(0, 3)
    .toUpperCase()
}

/** Market team by id, else by full name (optionally within a league). */
function useTeamLookup() {
  const market = useMarket()
  return useMemo(() => {
    const teams = market.data ?? []
    const byId = new Map(teams.map((t) => [t.id, t] as const))
    return (
      id: string | null,
      name: string | null,
      league?: string | null
    ): MarketTeam | undefined => {
      const hit = id ? byId.get(id) : undefined
      if (hit || !name) return hit
      const key = name.toLowerCase()
      return teams.find(
        (t) =>
          (!league || t.league === league) &&
          (t.fullName.toLowerCase() === key || t.teamName.toLowerCase() === key)
      )
    }
  }, [market.data])
}

type TeamLookup = ReturnType<typeof useTeamLookup>

function Crest({
  team,
  name,
}: {
  team: MarketTeam | undefined
  name: string | null
}) {
  const { c } = useTheme()
  if (!team && !name)
    return (
      <View
        style={{
          width: 32,
          height: 32,
          borderRadius: radius.avatar,
          backgroundColor: c.bg,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Coin size={16} />
      </View>
    )
  return (
    <TeamTile
      ticker={team?.ticker ?? initials(name ?? '')}
      color={team?.color ?? c.text3}
      league={team?.league}
      secondary={team?.secondaryColor}
      size={32}
    />
  )
}

function SeasonWinner({
  season: s,
  lookup,
}: {
  season: SeasonResult
  lookup: TeamLookup
}) {
  const { c } = useTheme()
  const team = lookup(null, s.champion_name, s.sport)
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${s.champion_name}, ${s.season_year} champions. See your season`}
      onPress={() =>
        router.push({ pathname: '/wrapped/[id]', params: { id: s.id } })
      }
      style={({ pressed }) => ({
        backgroundColor: c.surface,
        borderRadius: radius.card,
        padding: 16,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        opacity: pressed ? 0.85 : 1,
      })}
    >
      <Crest team={team} name={s.champion_name} />
      <View style={{ flex: 1, gap: 2 }}>
        <Text variant="overline" color={c.text3}>
          {sportEmoji(s.sport)} {s.season_year} season
        </Text>
        <Text variant="label" weight="700" numberOfLines={1}>
          {s.champion_name}
        </Text>
      </View>
      <View style={{ alignItems: 'flex-end', gap: 2 }}>
        <Coins
          value={Number(s.payout_per_share)}
          decimals={2}
          variant="label"
          weight="700"
        />
        <Text variant="caption" color={c.text3}>
          per share
        </Text>
      </View>
    </Pressable>
  )
}

const TYPE_LABELS: Record<string, string> = {
  BUY: 'Bought',
  ALLOCATION: 'Shares assigned',
  SELL: 'Sold',
  CHAMPIONSHIP: 'Season payout',
  EXPIRY: 'Shares retired',
  SEASON_PAYOUT: 'Season payout',
  DEPOSIT: 'Coins added',
  BONUS: 'Reward',
  WITHDRAWAL: 'Coins used',
  PURCHASE: 'Shop purchase',
}

function Entry({
  entry: t,
  lookup,
}: {
  entry: ActivityEntry
  lookup: TeamLookup
}) {
  const { c } = useTheme()
  const [expanded, setExpanded] = useState(false)
  const season = ['CHAMPIONSHIP', 'EXPIRY', 'SEASON_PAYOUT'].includes(t.type)
  const shareReward =
    t.type === 'BONUS' && t.amount === 0 && !!t.team_id && (t.quantity ?? 0) > 0
  const label = t.fresh_start
    ? 'Fresh start'
    : shareReward
      ? 'Free share'
      : (TYPE_LABELS[t.type] ?? 'Activity')
  const team = lookup(t.team_id, t.team_name, t.sport)
  const title = team?.teamName ?? t.team_name ?? label
  const showPnl = t.type === 'SELL' || season
  const pnl = t.realized_pnl
  const pnlColor =
    pnl === null || pnl === 0 ? c.text : pnl > 0 ? c.gain : c.loss
  const meta = [
    t.team_name || team ? label : null,
    relativeTime(t.created_at),
    t.status !== 'COMPLETED' ? t.status.toLowerCase() : null,
  ]
    .filter(Boolean)
    .join(' · ')
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${label} ${t.team_name ?? ''}, ${expanded ? 'hide' : 'show'} details`}
      accessibilityState={{ expanded }}
      onPress={() => setExpanded(!expanded)}
      style={{
        backgroundColor: c.surface,
        borderRadius: radius.card,
        padding: 16,
        gap: 12,
      }}
    >
      <View style={{ flexDirection: 'row', gap: 12 }}>
        <Crest team={team} name={t.team_name} />
        <View style={{ flex: 1, gap: 4 }}>
          <View style={styles.between}>
            <Text
              variant="label"
              weight="700"
              numberOfLines={1}
              style={{ flex: 1 }}
            >
              {title}
            </Text>
            {shareReward ? (
              <Text variant="label" weight="700">
                +{t.quantity} {t.quantity === 1 ? 'share' : 'shares'}
              </Text>
            ) : (
              <Coins
                value={t.amount}
                signed
                decimals={2}
                variant="label"
                weight="700"
              />
            )}
          </View>
          <View style={styles.between}>
            <Text
              variant="overline"
              color={c.text3}
              numberOfLines={1}
              style={{ flex: 1 }}
            >
              {meta}
            </Text>
            {showPnl ? (
              pnl === null ? (
                <Text variant="caption" color={c.text3}>
                  —
                </Text>
              ) : (
                <View style={styles.inline}>
                  <Coins
                    value={pnl}
                    signed
                    decimals={2}
                    variant="caption"
                    color={pnlColor}
                  />
                  {t.cost_basis && t.cost_basis > 0 ? (
                    <Text variant="caption" color={pnlColor}>
                      {formatPercent((pnl / t.cost_basis) * 100)}
                    </Text>
                  ) : null}
                </View>
              )
            ) : null}
          </View>
          {t.quantity !== null ? (
            <View style={styles.inline}>
              <Text variant="caption" color={c.text2}>
                {t.quantity} {t.quantity === 1 ? 'share' : 'shares'}
                {t.price_per_share !== null
                  ? shareReward
                    ? ' · awarded at'
                    : ' ×'
                  : season
                    ? ' · settled'
                    : ''}
              </Text>
              {t.price_per_share !== null ? (
                <Coins
                  value={t.price_per_share}
                  decimals={2}
                  variant="caption"
                  color={c.text2}
                />
              ) : null}
            </View>
          ) : null}
          {t.champion_name ? (
            <Text variant="caption" color={c.text3}>
              {t.season_year} winner · {t.champion_name}
            </Text>
          ) : null}
        </View>
      </View>
      {expanded ? (
        <View style={{ gap: 6, paddingLeft: 44 }}>
          {t.cost_basis !== null ? (
            <DetailRow label="Cost basis" value={t.cost_basis} />
          ) : null}
          <DetailRow label="Fee" value={t.fee} />
          <DetailRow label="Balance after" value={t.balance_after} />
        </View>
      ) : null}
    </Pressable>
  )
}

function DetailRow({ label, value }: { label: string; value: number }) {
  const { c } = useTheme()
  return (
    <View style={styles.between}>
      <Text variant="caption" color={c.text3}>
        {label}
      </Text>
      <Coins value={value} decimals={2} variant="caption" color={c.text2} />
    </View>
  )
}

const styles = {
  between: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  inline: { flexDirection: 'row', alignItems: 'center', gap: 4 },
} as const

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
        borderRadius: radius.button,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Text variant="label">{label}</Text>
    </Pressable>
  )
}
