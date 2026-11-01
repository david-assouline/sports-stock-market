import {
  canBuyAt,
  formatCoins,
  STARTING_BALANCE,
  radius,
  SPORT_EMOJI,
  sportName,
} from '@sporty/brand'
import { router, useFocusEffect } from 'expo-router'
import { useCallback, useMemo, useRef, useState } from 'react'
import { TextInput, View } from 'react-native'

import { Button } from '@/components/form'
import { GuestGiftCard } from '@/components/guest-gift-card'
import { trackEvent } from '@/lib/analytics'
import { Icon } from '@/components/icon'
import { TeamRow } from '@/components/team-row'
import { TeamHighlightCard } from '@/components/team-highlight-card'
import { Text } from '@/components/text'
import { FilterChips, Screen, Segmented, StateNote } from '@/components/ui'
import { DraftEntryCard } from '@/components/draft-entry-card'
import { useAuth } from '@/lib/auth'
import { useOptionalGame } from '@/lib/game'
import { useHeldTeamIds, useMarket } from '@/lib/queries'
import { useWatchlist } from '@/lib/watchlist'
import { topDailyMovers } from '@/lib/market-movers'
import { useTeamResults } from '@/lib/team-results'
import { teamResultLabel } from '@/lib/team-result-label'
import { sansFamily } from '@/theme/fonts'
import { useTheme } from '@/theme/theme'

const LEAGUES = ['All', 'NFL', 'NBA', 'NHL', 'MLB'] as const
const SORTS = ['Price', '% change'] as const
type Sort = (typeof SORTS)[number]

export default function MarketScreen() {
  const { c, mode } = useTheme()
  const market = useMarket()
  const { session, profile } = useAuth()
  const myTeamId = profile?.favorite_team_id ?? null
  const held = useHeldTeamIds().data
  const watchlist = useWatchlist().data
  // Teams whose lock countdown matters to this player.
  const cares = (id: string) =>
    id === myTeamId || !!held?.has(id) || !!watchlist?.has(id)
  const watched = (market.data ?? []).filter((t) => watchlist?.has(t.id))
  const search = useRef<TextInput>(null)
  const [league, setLeague] = useState<(typeof LEAGUES)[number]>('All')
  const [query, setQuery] = useState('')
  // Highest first; tapping the selected chip again flips the direction.
  const [order, setOrder] = useState<{ sort: Sort; descending: boolean }>({
    sort: 'Price',
    descending: true,
  })
  const { sort, descending } = order
  const sortLabels = SORTS.map((o) =>
    o === sort ? `${o} ${descending ? '↓' : '↑'}` : o
  )
  const pickSort = (label: string) => {
    const next = SORTS[sortLabels.indexOf(label)]
    if (!next) return
    setOrder((prev) =>
      prev.sort === next
        ? { sort: next, descending: !prev.descending }
        : { sort: next, descending: true }
    )
  }

  const teams = market.data ?? []
  // Only sports with listed teams get a chip: a sport switched off between
  // seasons would otherwise open an empty list.
  const leagues = useMemo(
    () =>
      market.data
        ? LEAGUES.filter(
            (l) => l === 'All' || market.data?.some((t) => t.league === l)
          )
        : LEAGUES,
    [market.data]
  )
  const current = leagues.includes(league) ? league : 'All'
  const list = useMemo(() => {
    const q = query.trim().toLowerCase()
    const matches = (market.data ?? [])
      .filter((t) => current === 'All' || t.league === current)
      .filter(
        (t) => !q || `${t.fullName} ${t.ticker}`.toLowerCase().includes(q)
      )
      .sort((a, b) => {
        const diff =
          sort === 'Price' ? b.price - a.price : b.changePct - a.changePct
        return descending ? diff : -diff
      })
    // My team pinned first whenever it's in the current filter.
    const mine = matches.find((t) => t.id === myTeamId)
    return mine ? [mine, ...matches.filter((t) => t !== mine)] : matches
  }, [market.data, current, query, sort, descending, myTeamId])
  const eligible = teams.filter(
    (t) => current === 'All' || t.league === current
  )
  const trending = [
    ...topDailyMovers(eligible, 1).map((team) => ({
      team,
      label: 'Biggest increase',
    })),
    ...topDailyMovers(eligible, 1, 'down').map((team) => ({
      team,
      label: 'Biggest decrease',
    })),
  ]
  const scores = useTeamResults(trending.map(({ team }) => team.id))
  // Daily quest: check today's movers here.
  const recordQuest = useOptionalGame()?.recordQuest
  const hasMovers = trending.length > 0
  useFocusEffect(
    useCallback(() => {
      if (hasMovers) recordQuest?.('movers')
    }, [hasMovers, recordQuest])
  )

  return (
    <Screen
      refreshing={market.refreshing || scores.refreshing}
      onRefresh={() => Promise.all([market.refresh(), scores.refresh()])}
    >
      <Text variant="title" weight="800">
        Market
      </Text>

      {!session ? <GuestGiftCard /> : null}
      {!session ? <DraftEntryCard /> : null}
      {!session ? (
        <View
          style={{
            backgroundColor: c.surface,
            borderRadius: radius.card,
            padding: 16,
            gap: 10,
          }}
        >
          <Text variant="headline">Pick your first team.</Text>
          <Text variant="body" color={c.text2}>
            Start with {formatCoins(STARTING_BALANCE)} free Sporty Coins.
            Nothing to deposit or withdraw.
          </Text>
          <Button
            label="Choose my first team"
            onPress={() => {
              void trackEvent({ name: 'first_team_started' })
              router.push('/first-team')
            }}
          />
        </View>
      ) : null}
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
          ref={search}
          keyboardAppearance={mode}
          selectionColor={c.text}
          value={query}
          onChangeText={setQuery}
          placeholder={`Search ${teams.length || ''} teams`}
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
        options={leagues}
        value={current}
        onChange={setLeague}
        labels={SPORT_EMOJI}
        // Screen readers say the sport, never the league name.
        accessibilityLabel={sportName}
      />

      {trending.length > 0 && !query ? (
        <>
          <Text variant="overline" color={c.text3}>
            Trending today
          </Text>
          {scores.error ? (
            <StateNote
              error="Could not load recent scores."
              onRetry={scores.refresh}
              retrying={scores.refreshing}
              stale
            />
          ) : null}
          <View style={{ flexDirection: 'row', gap: 10 }}>
            {trending.map(({ team: t, label }) => (
              <TeamHighlightCard
                key={t.id}
                team={t}
                accessibilityLabel={`${t.fullName}, trending`}
                movementLabel={label}
                result={teamResultLabel(
                  scores.data?.find((r) => r.team_id === t.id),
                  t.fullName,
                  teams
                )}
                scoreState={
                  scores.loading ? 'loading' : scores.error ? 'error' : 'empty'
                }
              />
            ))}
          </View>
        </>
      ) : null}

      {watched.length > 0 && !query ? (
        <>
          <Text variant="overline" color={c.text3}>
            Watching
          </Text>
          <View style={{ gap: 14 }}>
            {watched.map((t) => (
              <TeamRow
                key={t.id}
                team={t}
                sparkline
                sellOnly={!canBuyAt(t.price)}
                showLock
              />
            ))}
          </View>
        </>
      ) : null}

      <Text variant="overline" color={c.text3}>
        {current === 'All' ? 'All teams' : sportName(current)}
      </Text>
      <FilterChips
        options={sortLabels}
        value={sortLabels[SORTS.indexOf(sort)] ?? sort}
        onChange={pickSort}
      />
      <StateNote
        loading={market.loading}
        error={market.error}
        onRetry={() => void market.refresh()}
        retrying={market.refreshing}
        stale={market.data !== undefined}
        empty={
          market.data && list.length === 0
            ? query.trim()
              ? `No teams match “${query.trim()}”.`
              : 'No teams are open right now.'
            : undefined
        }
      />
      <View style={{ gap: 14 }}>
        {list.map((t) => (
          <TeamRow
            key={t.id}
            team={t}
            sparkline
            sellOnly={!canBuyAt(t.price)}
            showLock={cares(t.id)}
          />
        ))}
      </View>
    </Screen>
  )
}
