import {
  CREST_HEX_PATH,
  CREST_VIEWBOX,
  crestFontSize,
  radius,
  SPORT_EMOJI,
  sportName,
} from '@sporty/brand'
import * as Haptics from 'expo-haptics'
import { router } from 'expo-router'
import { useEffect, useRef, useState } from 'react'
import { Pressable, View } from 'react-native'
import Svg, { Path, Text as SvgText } from 'react-native-svg'

import { Icon } from '@/components/icon'
import { TeamTile } from '@/components/team-tile'
import { Text } from '@/components/text'
import { BackHeader, Screen, Segmented, StateNote } from '@/components/ui'
import {
  ALBUM_SPORTS,
  type AlbumDivision,
  type AlbumSport,
  type AlbumSportKey,
  type AlbumTeam,
  parseAlbum,
  progressLabel,
  rewardLabel,
  seasonLabel,
  setLine,
  setStatus,
  teamTileState,
} from '@/lib/album'
import { useGame } from '@/lib/game'
import { useQuery } from '@/lib/queries'
import { supabase } from '@/lib/supabase'
import { sansFamily } from '@/theme/fonts'
import { useTheme } from '@/theme/theme'

const CREST = 40

export default function AlbumScreen() {
  const { c } = useTheme()
  const { refresh: refreshGame, openGiftIds } = useGame()
  // get_album claims completed sets first, so every load can grant gifts.
  const album = useQuery('album', async () => {
    const { data, error } = await supabase.rpc('get_album')
    if (error || !data) throw new Error('Could not load your album.')
    return parseAlbum(data)
  })
  const [picked, setPicked] = useState<AlbumSportKey>('NFL')

  // New gifts open with the normal reveal, once each.
  const revealed = useRef(new Set<string>())
  const granted = album.data?.granted
  useEffect(() => {
    const ids = (granted ?? []).filter((id) => !revealed.current.has(id))
    if (ids.length === 0) return
    ids.forEach((id) => revealed.current.add(id))
    void Haptics.notificationAsync(
      Haptics.NotificationFeedbackType.Success
    ).catch(() => {})
    void refreshGame()
      .then(() => openGiftIds(ids))
      .catch(() => {})
  }, [granted, refreshGame, openGiftIds])

  const sports = album.data?.sports ?? []
  const options = ALBUM_SPORTS.filter((s) => sports.some((x) => x.sport === s))
  const sport = sports.find((s) => s.sport === picked) ?? sports[0]

  return (
    <Screen refreshing={album.refreshing} onRefresh={album.refresh}>
      <BackHeader />
      <Text variant="title" weight="800">
        Season album
      </Text>
      <Text variant="caption" color={c.text3}>
        Hold every team in a division at once to unlock a gift.
      </Text>
      {options.length > 1 && sport ? (
        <Segmented
          options={options}
          value={sport.sport}
          onChange={setPicked}
          labels={SPORT_EMOJI}
          accessibilityLabel={(o) => sportName(o)}
        />
      ) : null}
      <StateNote
        loading={album.loading}
        error={album.error}
        onRetry={() => void album.refresh()}
        retrying={album.refreshing}
        stale={album.data !== undefined}
        empty={album.data && sports.length === 0 ? 'No album yet.' : undefined}
      />
      {sport ? (
        <>
          <SportCard sport={sport} />
          {sport.divisions.map((d) => (
            <DivisionCard key={d.division} division={d} league={sport.sport} />
          ))}
          <Text variant="caption" color={c.text3}>
            Dimmed teams can’t be bought right now and don’t count.
          </Text>
        </>
      ) : null}
    </Screen>
  )
}

function SportCard({ sport }: { sport: AlbumSport }) {
  const { c } = useTheme()
  const name = sportName(sport.sport)
  const status = setStatus(sport)
  const line =
    status === 'rewarded'
      ? 'Complete. Season badge earned.'
      : status === 'open'
        ? `Hold every ${name.toLowerCase()} team at once for a season badge.`
        : setLine(sport)
  return (
    <View
      accessibilityLabel={`${name} ${seasonLabel(sport.sport, sport.season)}: ${progressLabel(sport)} teams. ${line}`}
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
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 12,
        }}
      >
        <Text variant="overline" color={c.text3} style={{ flex: 1 }}>
          {`${name} ${seasonLabel(sport.sport, sport.season)}`}
        </Text>
        <RewardChip shares={sport.shares} status={status} />
      </View>
      <Text variant="hero" weight="800">
        {progressLabel(sport)}
      </Text>
      <Text variant="caption" color={c.text2}>
        {line}
      </Text>
    </View>
  )
}

function DivisionCard({
  division,
  league,
}: {
  division: AlbumDivision
  league: string
}) {
  const { c } = useTheme()
  const status = setStatus(division)
  return (
    <View
      style={{
        backgroundColor: c.surface,
        borderRadius: radius.card,
        padding: 16,
        gap: 12,
      }}
    >
      <View
        accessible
        accessibilityLabel={`${division.division}: ${progressLabel(division)} teams, ${rewardLabel(division.shares)}. ${setLine(division)}`}
        style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}
      >
        <Text variant="label" weight="700" style={{ flex: 1 }}>
          {division.division}
        </Text>
        <Text variant="label" weight="700" color={c.text2}>
          {progressLabel(division)}
        </Text>
        <RewardChip shares={division.shares} status={status} />
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {division.teams.map((t) => (
          <Crest key={t.id} team={t} league={league} />
        ))}
      </View>
      {status === 'open' ? null : (
        <Text variant="caption" color={c.text3}>
          {setLine(division)}
        </Text>
      )}
    </View>
  )
}

/** The set's gift. Trophy yellow once it's been won (game layer). */
function RewardChip({
  shares,
  status,
}: {
  shares: number
  status: ReturnType<typeof setStatus>
}) {
  const { c } = useTheme()
  const won = status === 'rewarded' || status === 'complete'
  const shut = status === 'closed' || status === 'empty'
  const color = won ? c.onTrophy : c.text2
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
        paddingHorizontal: 8,
        paddingVertical: 3,
        borderRadius: radius.chip,
        backgroundColor: won ? c.trophy : c.bg,
        opacity: shut ? 0.6 : 1,
      }}
    >
      <Icon
        name={won ? 'check' : shut ? 'lock' : 'gift'}
        size={12}
        color={color}
      />
      <Text variant="caption" weight="700" color={color}>
        {rewardLabel(shares)}
      </Text>
    </View>
  )
}

/** Held: full crest. Missing: an empty outline slot. Can't buy: dimmed. */
function Crest({ team, league }: { team: AlbumTeam; league: string }) {
  const { c } = useTheme()
  const state = teamTileState(team)
  const label =
    state === 'held'
      ? `${team.name}, held`
      : state === 'missing'
        ? `${team.name}, not held`
        : `${team.name}, can’t be bought right now`
  const fontSize = crestFontSize(team.ticker.slice(0, 3))
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={() => router.push(`/team/${team.id}`)}
      style={{ opacity: state === 'unavailable' ? 0.3 : 1 }}
    >
      {state === 'missing' ? (
        <Svg width={CREST} height={CREST} viewBox={CREST_VIEWBOX}>
          <Path
            d={CREST_HEX_PATH}
            fill="none"
            stroke={c.text3}
            strokeWidth={4}
            strokeDasharray="8 6"
            strokeLinejoin="round"
          />
          <SvgText
            x={50}
            y={47 + fontSize * 0.36}
            textAnchor="middle"
            fontFamily={sansFamily('800')}
            fontSize={fontSize}
            letterSpacing={-1}
            fill={c.text3}
          >
            {team.ticker.slice(0, 3)}
          </SvgText>
        </Svg>
      ) : (
        <TeamTile
          ticker={team.ticker}
          color={team.color}
          league={league}
          secondary={team.secondary}
          size={CREST}
        />
      )}
    </Pressable>
  )
}
