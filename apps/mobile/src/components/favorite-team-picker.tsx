import { radius, SPORT_EMOJI, sportEmoji, sportName } from '@sporty/brand'
import { useMemo, useState } from 'react'
import { Pressable, TextInput, View } from 'react-native'

import { Icon } from '@/components/icon'
import { TeamTile } from '@/components/team-tile'
import { Text } from '@/components/text'
import { Segmented, StateNote } from '@/components/ui'
import type { MarketTeam, QueryState } from '@/lib/queries'
import { sansFamily } from '@/theme/fonts'
import { useTheme } from '@/theme/theme'

const SPORTS = ['All', 'NFL', 'NBA', 'NHL', 'MLB'] as const

/** Searchable, sport-filtered team list with a single checked selection. */
export function FavoriteTeamPicker({
  market,
  value,
  onChange,
  disabled = false,
}: {
  market: QueryState<MarketTeam[]>
  value: string | null
  onChange: (team: MarketTeam) => void
  disabled?: boolean
}) {
  const { c, mode } = useTheme()
  const [picked, setSport] = useState<(typeof SPORTS)[number]>('All')
  const [query, setQuery] = useState('')
  // Sports between seasons have no listed teams, so no chip.
  const sports = useMemo(
    () =>
      market.data
        ? SPORTS.filter(
            (s) => s === 'All' || market.data?.some((t) => t.league === s)
          )
        : SPORTS,
    [market.data]
  )
  const sport = sports.includes(picked) ? picked : 'All'
  const list = useMemo(() => {
    const q = query.trim().toLowerCase()
    return (market.data ?? [])
      .filter((t) => sport === 'All' || t.league === sport)
      .filter(
        (t) => !q || `${t.fullName} ${t.ticker}`.toLowerCase().includes(q)
      )
      .sort((a, b) => a.fullName.localeCompare(b.fullName))
  }, [market.data, sport, query])

  return (
    <View style={{ gap: 12 }}>
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: 10,
          height: 48,
          paddingHorizontal: 14,
          borderRadius: radius.button,
          backgroundColor: c.surface,
        }}
      >
        <Icon name="search" size={18} color={c.text3} />
        <TextInput
          keyboardAppearance={mode}
          selectionColor={c.text}
          value={query}
          onChangeText={setQuery}
          editable={!disabled}
          placeholder="Search teams"
          placeholderTextColor={c.text3}
          accessibilityLabel="Search teams"
          autoCorrect={false}
          style={{
            flex: 1,
            fontFamily: sansFamily('400'),
            fontSize: 16,
            color: c.text,
          }}
        />
      </View>
      <Segmented
        options={sports}
        value={sport}
        onChange={setSport}
        labels={SPORT_EMOJI}
        // Screen readers say the sport, never the league name.
        accessibilityLabel={sportName}
      />
      {market.data === undefined ? (
        <StateNote
          loading={market.loading}
          error={market.error}
          onRetry={market.refresh}
          retrying={market.refreshing}
        />
      ) : list.length === 0 ? (
        <StateNote empty="No teams match that search." />
      ) : (
        <View style={{ gap: 2 }}>
          {list.map((t) => {
            const selected = t.id === value
            return (
              <Pressable
                key={t.id}
                accessibilityRole="radio"
                accessibilityLabel={`${t.fullName}, ${sportName(t.league)}`}
                accessibilityState={{ checked: selected, disabled }}
                disabled={disabled}
                onPress={() => onChange(t)}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 12,
                  minHeight: 56,
                  paddingHorizontal: 10,
                  borderRadius: radius.button,
                  backgroundColor: selected ? c.surface : 'transparent',
                }}
              >
                <TeamTile
                  ticker={t.ticker}
                  color={t.color}
                  league={t.league}
                  secondary={t.secondaryColor}
                  size={36}
                />
                <View style={{ flex: 1 }}>
                  <Text
                    variant="label"
                    weight={selected ? '700' : '600'}
                    numberOfLines={1}
                  >
                    {t.fullName}
                  </Text>
                  <Text variant="caption" color={c.text3}>
                    {sportEmoji(t.league)} {sportName(t.league)}
                  </Text>
                </View>
                {selected ? (
                  <View
                    style={{
                      width: 26,
                      height: 26,
                      borderRadius: radius.pill,
                      backgroundColor: c.ink,
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <Icon
                      name="check"
                      size={16}
                      color={c.onInk}
                      strokeWidth={2.5}
                    />
                  </View>
                ) : (
                  <View
                    style={{
                      width: 26,
                      height: 26,
                      borderRadius: radius.pill,
                      borderWidth: 2,
                      borderColor: c.line,
                    }}
                  />
                )}
              </Pressable>
            )
          })}
        </View>
      )}
    </View>
  )
}

/** Compact summary of the chosen team, or a muted "none" line. */
export function FavoriteTeamSummary({ team }: { team: MarketTeam | null }) {
  const { c } = useTheme()
  if (!team)
    return (
      <Text variant="body" color={c.text3}>
        No team picked yet.
      </Text>
    )
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
      <TeamTile
        ticker={team.ticker}
        color={team.color}
        league={team.league}
        secondary={team.secondaryColor}
        size={40}
      />
      <View style={{ flex: 1 }}>
        <Text variant="label" weight="700" numberOfLines={1}>
          {team.fullName}
        </Text>
        <Text variant="caption" color={c.text3}>
          {sportEmoji(team.league)} {sportName(team.league)}
        </Text>
      </View>
    </View>
  )
}
