import {
  CHAMPION_PAYOUT_PER_SHARE,
  formatPercent,
  radius,
  SPORT_EMOJI,
  sportName,
} from '@sporty/brand'
import { router } from 'expo-router'
import { useMemo, useState } from 'react'
import { Pressable, View } from 'react-native'

import { Coins } from '@/components/coin'
import { LockChip } from '@/components/lock-chip'
import { kickoffLabel } from '@/components/team-game'
import { TeamTile } from '@/components/team-tile'
import { Text } from '@/components/text'
import { BackHeader, Screen, Segmented, StateNote } from '@/components/ui'
import { useAuth } from '@/lib/auth'
import {
  dayBounds,
  gameDayRows,
  scoreOf,
  type DayGame,
  type GameRow,
} from '@/lib/gameday'
import {
  unwrap,
  useMarket,
  usePortfolio,
  useQuery,
  type MarketTeam,
} from '@/lib/queries'
import { supabase } from '@/lib/supabase'
import { useNow } from '@/lib/use-now'
import { useWatchlist } from '@/lib/watchlist'
import { useTheme } from '@/theme/theme'

const DAYS = { Yesterday: -1, Today: 0, Tomorrow: 1 } as const
type Day = keyof typeof DAYS

function useGamesOn(offset: number) {
  // The day is fixed per query key, so a long-open screen keeps its day.
  const [now] = useState(() => new Date())
  const { start, end } = dayBounds(now, offset)
  return useQuery(`gameday:${start}`, async () => {
    const rows = await unwrap(
      supabase
        .from('games')
        .select('id,commence_time,home_team,away_team,scores,completed')
        .gte('commence_time', new Date(start).toISOString())
        .lt('commence_time', new Date(end).toISOString())
        .order('commence_time')
        .limit(200)
    )
    return rows as DayGame[]
  })
}

/**
 * Game Day: every game on a day with both teams' prices, the player's own
 * games first with what they hold riding on them. Scores arrive with the
 * twice-daily sync, so there are no live scores here.
 */
export default function GameDayScreen() {
  const { c } = useTheme()
  const { session } = useAuth()
  const portfolio = usePortfolio()
  const market = useMarket(!session)
  const watchlist = useWatchlist()
  const [day, setDay] = useState<Day>('Today')
  const [sport, setSport] = useState<string>('All')
  const games = useGamesOn(DAYS[day])

  const teams = (session ? portfolio.data?.market : market.data) ?? []
  const held = useMemo(
    () =>
      new Map(
        (portfolio.data?.holdings ?? []).map((h) => [h.teamId, h.quantity])
      ),
    [portfolio.data]
  )
  const mine = useMemo(
    () => new Set([...held.keys(), ...(watchlist.data?.keys() ?? [])]),
    [held, watchlist.data]
  )
  const all = gameDayRows(games.data ?? [], teams, { mine, sport: null })
  const sports = [
    'All',
    ...new Set(
      [...all.mine, ...all.others].map((r) => (r.home ?? r.away)!.league)
    ),
  ]
  const shown = gameDayRows(games.data ?? [], teams, {
    mine,
    sport: sport === 'All' ? null : sport,
  })

  return (
    <Screen refreshing={games.refreshing} onRefresh={games.refresh}>
      <BackHeader title="Game Day" />
      <Segmented
        options={Object.keys(DAYS) as Day[]}
        value={day}
        onChange={setDay}
      />
      {sports.length > 2 ? (
        <Segmented
          options={sports}
          value={sports.includes(sport) ? sport : 'All'}
          onChange={setSport}
          labels={SPORT_EMOJI}
          accessibilityLabel={(s) =>
            s === 'All' ? 'All sports' : sportName(s)
          }
        />
      ) : null}
      <StateNote
        loading={games.loading}
        error={games.error}
        onRetry={() => void games.refresh()}
        retrying={games.refreshing}
        stale={games.data !== undefined}
        empty={
          games.data && shown.mine.length + shown.others.length === 0
            ? `No games ${day === 'Today' ? 'today' : day.toLowerCase()}.`
            : undefined
        }
      />
      {shown.mine.length > 0 ? (
        <>
          <Text variant="headline">Your games</Text>
          {shown.mine.map((r) => (
            <GameCard key={r.game.id} row={r} held={held} />
          ))}
        </>
      ) : null}
      {shown.others.length > 0 ? (
        <>
          <Text variant="headline">
            {shown.mine.length > 0 ? 'All games' : 'Games'}
          </Text>
          {shown.others.map((r) => (
            <GameCard key={r.game.id} row={r} held={held} />
          ))}
        </>
      ) : null}
      <Text variant="caption" color={c.text3} align="center">
        Scores update twice a day. Prices move with each result.
      </Text>
    </Screen>
  )
}

function GameCard({
  row,
  held,
}: {
  row: GameRow<MarketTeam>
  held: ReadonlyMap<string, number>
}) {
  const { c } = useTheme()
  const { game, home, away } = row
  const awayScore = scoreOf(game, game.away_team)
  const homeScore = scoreOf(game, game.home_team)
  const final = !!game.completed && awayScore !== null && homeScore !== null
  const now = useNow(60_000)
  const started = Date.parse(game.commence_time) <= now
  const stakes = [away, home].flatMap((t) =>
    t && (held.get(t.id) ?? 0) > 0 ? [{ team: t, qty: held.get(t.id)! }] : []
  )
  const lockTeam = [away, home].find((t) => t && !t.isLocked && t.locksAt)
  return (
    <View
      style={{
        borderRadius: radius.card,
        backgroundColor: c.surface,
        padding: 14,
        gap: 10,
      }}
    >
      <TeamLine
        team={away}
        name={game.away_team}
        score={awayScore}
        won={final && awayScore! > homeScore!}
      />
      <TeamLine
        team={home}
        name={game.home_team}
        score={homeScore}
        won={final && homeScore! > awayScore!}
        home
      />
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: 8,
        }}
      >
        <Text variant="caption" color={c.text3}>
          {final
            ? 'Final'
            : started
              ? 'Started · the score lands at the next sync'
              : kickoffLabel(game.commence_time, now)}
        </Text>
        {!final && !started && lockTeam ? (
          <LockChip locksAt={lockTeam.locksAt} isLocked={false} />
        ) : null}
      </View>
      {stakes.map(({ team, qty }) => (
        <View
          key={team.id}
          style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}
        >
          <Text variant="caption" weight="600">
            You hold {qty} {team.teamName} · pays
          </Text>
          <Coins
            value={qty * CHAMPION_PAYOUT_PER_SHARE}
            variant="caption"
            weight="600"
            decimals={0}
          />
          <Text variant="caption" weight="600">
            if they win it all
          </Text>
        </View>
      ))}
    </View>
  )
}

function TeamLine({
  team,
  name,
  score,
  won,
  home = false,
}: {
  team: MarketTeam | undefined
  name: string
  score: number | null
  won: boolean
  home?: boolean
}) {
  const { c } = useTheme()
  const flat = !team || Math.round(team.changePct * 100) === 0
  const tone = flat ? c.text3 : team.changePct > 0 ? c.gain : c.loss
  return (
    <Pressable
      accessibilityRole={team ? 'button' : undefined}
      disabled={!team}
      onPress={() =>
        team && router.push({ pathname: '/team/[id]', params: { id: team.id } })
      }
      style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}
    >
      {team ? (
        <TeamTile
          ticker={team.ticker}
          color={team.color}
          league={team.league}
          secondary={team.secondaryColor}
          size={32}
        />
      ) : (
        <View style={{ width: 32 }} />
      )}
      <View style={{ flex: 1 }}>
        <Text variant="label" weight={won ? '800' : '600'} numberOfLines={1}>
          {home ? '@ ' : ''}
          {team?.teamName ?? name}
        </Text>
        {team ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Coins value={team.price} variant="caption" decimals={2} />
            <Text variant="caption" color={tone}>
              {formatPercent(team.changePct)}
            </Text>
          </View>
        ) : null}
      </View>
      {score !== null ? (
        <Text
          variant="title"
          weight={won ? '800' : '500'}
          color={won ? c.text : c.text2}
        >
          {score}
        </Text>
      ) : null}
    </Pressable>
  )
}
