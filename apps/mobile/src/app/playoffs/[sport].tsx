import { radius, sportEmoji, sportName } from '@sporty/brand'
import { router, useLocalSearchParams } from 'expo-router'
import { Pressable, View } from 'react-native'

import { Coins } from '@/components/coin'
import { kickoffLabel } from '@/components/team-game'
import { TeamTile } from '@/components/team-tile'
import { Text } from '@/components/text'
import { BackHeader, Screen, StateNote } from '@/components/ui'
import { seasonLabel } from '@/lib/album'
import {
  seriesLine,
  usePlayoffs,
  type Series,
  type SeriesTeam,
} from '@/lib/playoffs'
import type { League } from '@/lib/queries'
import { useNow } from '@/lib/use-now'
import { useTheme } from '@/theme/theme'

const SPORTS: readonly League[] = ['NFL', 'NBA', 'NHL', 'MLB']

/** A sport's postseason as series: still playing first, then finished. */
export default function PlayoffsScreen() {
  const { c } = useTheme()
  const params = useLocalSearchParams<{ sport: string; season?: string }>()
  const sport = SPORTS.find((s) => s === params.sport)
  const season = Number(params.season) || undefined
  const playoffs = usePlayoffs(sport, season)
  const p = playoffs.data
  const playing = p?.series.filter((s) => !s.over) ?? []
  const done = p?.series.filter((s) => s.over) ?? []
  return (
    <Screen refreshing={playoffs.refreshing} onRefresh={playoffs.refresh}>
      <BackHeader
        title={
          sport
            ? `${sportEmoji(sport)} ${sportName(sport)} playoffs`
            : 'Playoffs'
        }
      />
      {p?.seasonYear && sport ? (
        <Text variant="overline" color={c.text3}>
          {seasonLabel(sport, p.seasonYear)} postseason
        </Text>
      ) : null}
      <StateNote
        loading={playoffs.loading}
        error={sport ? playoffs.error : 'That sport is not listed.'}
        onRetry={() => void playoffs.refresh()}
        retrying={playoffs.refreshing}
        stale={playoffs.data !== undefined}
        empty={
          p && p.series.length === 0
            ? 'The playoffs have not started yet.'
            : undefined
        }
      />
      {playing.length > 0 ? (
        <>
          <Text variant="headline">Still playing</Text>
          {playing.map((s) => (
            <SeriesCard key={s.teams.map((t) => t.name).join('|')} series={s} />
          ))}
        </>
      ) : null}
      {done.length > 0 ? (
        <>
          <Text variant="headline">
            {playing.length > 0 ? 'Finished' : 'Every series'}
          </Text>
          {done.map((s) => (
            <SeriesCard key={s.teams.map((t) => t.name).join('|')} series={s} />
          ))}
        </>
      ) : null}
      <Text variant="caption" color={c.text3} align="center">
        Series are grouped from game results, which sync twice a day.
      </Text>
    </Screen>
  )
}

function SeriesCard({ series: s }: { series: Series }) {
  const { c } = useTheme()
  const now = useNow(60_000)
  const [a, b] = s.teams
  const leader = a.wins === b.wins ? null : a.wins > b.wins ? a : b
  return (
    <View
      accessible
      accessibilityLabel={seriesLine(s)}
      style={{
        borderRadius: radius.card,
        backgroundColor: c.surface,
        padding: 14,
        gap: 10,
      }}
    >
      {[a, b].map((t) => (
        <SeriesTeamLine
          key={t.name}
          team={t}
          leading={leader === t}
          out={s.over && leader !== null && leader !== t}
        />
      ))}
      <Text variant="caption" color={c.text3}>
        {seriesLine(s)}
        {!s.over && s.nextGame
          ? ` · Next ${kickoffLabel(s.nextGame, now)}`
          : ''}
      </Text>
    </View>
  )
}

function SeriesTeamLine({
  team: t,
  leading,
  out,
}: {
  team: SeriesTeam
  leading: boolean
  out: boolean
}) {
  const { c } = useTheme()
  return (
    <Pressable
      accessibilityRole={t.id ? 'button' : undefined}
      disabled={!t.id}
      onPress={() =>
        t.id && router.push({ pathname: '/team/[id]', params: { id: t.id } })
      }
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        opacity: out ? 0.5 : 1,
      }}
    >
      {t.ticker && t.color ? (
        <TeamTile
          ticker={t.ticker}
          color={t.color}
          secondary={t.secondary ?? undefined}
          size={32}
        />
      ) : (
        <View style={{ width: 32 }} />
      )}
      <View style={{ flex: 1 }}>
        <Text
          variant="label"
          weight={leading ? '800' : '600'}
          numberOfLines={1}
        >
          {t.teamName ?? t.name}
        </Text>
        {t.price !== null && !out ? (
          <Coins value={t.price} variant="caption" decimals={2} />
        ) : null}
      </View>
      <Text
        variant="title"
        weight={leading ? '800' : '500'}
        color={leading ? c.text : c.text2}
      >
        {t.wins}
      </Text>
    </Pressable>
  )
}
