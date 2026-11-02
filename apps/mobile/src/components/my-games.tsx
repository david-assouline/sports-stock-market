import { radius } from '@sporty/brand'
import { Link } from 'expo-router'
import { Pressable, View } from 'react-native'

import { kickoffLabel } from '@/components/team-game'
import { TeamTile } from '@/components/team-tile'
import { Text } from '@/components/text'
import type { TeamGame } from '@/lib/investing'
import { useQuery, unwrap, type MarketTeam } from '@/lib/queries'
import { supabase } from '@/lib/supabase'
import { useTheme } from '@/theme/theme'

/** Games from 4 hours ago (still live) to the next 30 hours. */
const WINDOW_BACK_MS = 4 * 3_600_000
const WINDOW_AHEAD_MS = 30 * 3_600_000

export interface MyTeam {
  team: MarketTeam
  /** Shares held; 0 for a favorite team the player doesn't own yet. */
  quantity: number
}

/** One request for every game involving the player's teams. */
function useMyGames(names: readonly string[]) {
  const key = [...new Set(names)].sort()
  return useQuery(
    `my-games:${key.join('|')}`,
    async () => {
      const list = key.map((n) => `"${n.replace(/"/g, '')}"`).join(',')
      const now = Date.now()
      const rows = await unwrap(
        supabase
          .from('games')
          .select(
            'id,commence_time,home_team,away_team,scores,last_update,updated_at'
          )
          .gte('commence_time', new Date(now - WINDOW_BACK_MS).toISOString())
          .lte('commence_time', new Date(now + WINDOW_AHEAD_MS).toISOString())
          .or(`home_team.in.(${list}),away_team.in.(${list})`)
          .order('commence_time')
          .limit(6)
      )
      return (rows as Omit<TeamGame, 'checked_at'>[]).map((g) => ({
        ...g,
        checked_at: now,
      }))
    },
    key.length > 0
  )
}

/** Home's game-day strip: the player's teams that play today or tonight. */
export function MyGamesToday({
  teams,
  market = [],
}: {
  teams: readonly MyTeam[]
  /** Every team, so opponents show their short name ("Brewers"). */
  market?: readonly MarketTeam[]
}) {
  const { c } = useTheme()
  const byName = new Map(teams.map((t) => [t.team.fullName, t] as const))
  const shortName = (full: string) =>
    market.find((t) => t.fullName === full)?.teamName ?? full
  const games = useMyGames([...byName.keys()])
  const rows = (games.data ?? [])
    .map((g) => {
      const mine = byName.get(g.home_team) ?? byName.get(g.away_team)
      return mine ? { game: g, mine } : null
    })
    .filter((r) => r !== null)
    .slice(0, 3)
  if (rows.length === 0) return null

  return (
    <View style={{ gap: 10 }}>
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <Text variant="headline">Your teams play</Text>
        <Link href="/gameday" asChild>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="All of today's games"
            style={{ minHeight: 44, justifyContent: 'center' }}
          >
            <Text variant="caption" weight="700">
              All games →
            </Text>
          </Pressable>
        </Link>
      </View>
      {rows.map(({ game, mine }) => {
        const opponent =
          game.home_team === mine.team.fullName
            ? `vs ${shortName(game.away_team)}`
            : `at ${shortName(game.home_team)}`
        const started = Date.parse(game.commence_time) <= game.checked_at
        const score = started ? scoreLine(game, mine.team.fullName) : null
        return (
          <Link
            key={game.id}
            href={{ pathname: '/team/[id]', params: { id: mine.team.id } }}
            asChild
          >
            <Pressable
              accessibilityRole="button"
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 12,
                padding: 12,
                borderRadius: radius.card,
                backgroundColor: c.surface,
              }}
            >
              <TeamTile
                ticker={mine.team.ticker}
                color={mine.team.color}
                league={mine.team.league}
                secondary={mine.team.secondaryColor}
                size={36}
              />
              <View style={{ flex: 1 }}>
                <Text variant="label" weight="700" numberOfLines={1}>
                  {mine.team.teamName} {opponent}
                </Text>
                <Text variant="caption" color={c.text3} numberOfLines={1}>
                  {score ?? kickoffLabel(game.commence_time, game.checked_at)}
                </Text>
              </View>
              {mine.quantity > 0 ? (
                <Text variant="caption" color={c.text2}>
                  {mine.quantity} {mine.quantity === 1 ? 'share' : 'shares'}
                </Text>
              ) : null}
            </Pressable>
          </Link>
        )
      })}
    </View>
  )
}

/** "Live" until there is a score, then "4–2" with the player's team first. */
function scoreLine(game: Omit<TeamGame, 'checked_at'>, mine: string): string {
  const ours = game.scores?.find((s) => s.name === mine)?.score
  const theirs = game.scores?.find((s) => s.name !== mine)?.score
  return ours && theirs ? `${ours}–${theirs}` : 'Live'
}
