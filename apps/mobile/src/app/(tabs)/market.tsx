import {
  canBuyAt,
  formatCoins,
  STARTING_BALANCE,
  radius,
  SPORT_EMOJI,
  sportName,
} from '@sporty/brand'
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router'
import { useCallback, useMemo, useRef, useState } from 'react'
import {
  Pressable,
  RefreshControl,
  SectionList,
  TextInput,
  View,
} from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { Button } from '@/components/form'
import { GuestGiftCard } from '@/components/guest-gift-card'
import { trackEvent } from '@/lib/analytics'
import { Icon } from '@/components/icon'
import { TeamRow } from '@/components/team-row'
import { TeamHighlightCard } from '@/components/team-highlight-card'
import { Text } from '@/components/text'
import { useTabBarClearance } from '@/components/floating-tab-bar'
import { FilterChips, Segmented, StateNote } from '@/components/ui'
import { DraftEntryCard } from '@/components/draft-entry-card'
import { useAuth } from '@/lib/auth'
import { useOptionalGame } from '@/lib/game'
import { LivePlayoffLinks } from '@/components/playoff-links'
import { OffseasonList } from '@/components/season-cards'
import { marketSections } from '@/lib/market-sections'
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
  const insets = useSafeAreaInsets()
  const bottom = useTabBarClearance()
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
  // Home's "is back" card opens the Market on that sport, even when the tab
  // is already mounted (the param changes, so the filter follows it once).
  const { sport } = useLocalSearchParams<{ sport?: string }>()
  const fromParam = LEAGUES.find((l) => l === sport) ?? 'All'
  const [league, setLeague] = useState<(typeof LEAGUES)[number]>(fromParam)
  const [seenParam, setSeenParam] = useState(sport)
  if (sport !== seenParam) {
    setSeenParam(sport)
    setLeague(fromParam)
  }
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
    return matches
  }, [market.data, current, query, sort, descending])
  // A search or a re-sort reads as one list; otherwise group by what matters.
  const sections = useMemo(
    () =>
      marketSections(list, {
        held: held ?? new Set(),
        favoriteId: myTeamId,
        flat: !!query.trim() || sort !== 'Price' || !descending,
      }),
    [list, held, myTeamId, query, sort, descending]
  )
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
    <SectionList
      sections={sections}
      keyExtractor={(t) => t.id}
      stickySectionHeadersEnabled={false}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      automaticallyAdjustKeyboardInsets
      showsVerticalScrollIndicator={false}
      initialNumToRender={16}
      style={{ flex: 1, backgroundColor: c.bg }}
      contentContainerStyle={{
        paddingTop: insets.top + 12,
        paddingHorizontal: 22,
        paddingBottom: bottom,
      }}
      refreshControl={
        <RefreshControl
          refreshing={market.refreshing || scores.refreshing}
          onRefresh={() => Promise.all([market.refresh(), scores.refresh()])}
          tintColor={c.text3}
        />
      }
      ListHeaderComponent={
        <View style={{ gap: 16 }}>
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

          {query ? null : <LivePlayoffLinks league={current} />}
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
                      scores.loading
                        ? 'loading'
                        : scores.error
                          ? 'error'
                          : 'empty'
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

          {query.trim() ? null : <OffseasonList />}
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
        </View>
      }
      renderSectionHeader={({ section }) => (
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            paddingTop: 22,
            paddingBottom: 12,
          }}
        >
          <Text
            variant="label"
            weight="700"
            color={c.text2}
            accessibilityRole="header"
          >
            {section.title}
          </Text>
          {section.key === 'today' ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="All of today's games"
              onPress={() => router.push('/gameday')}
              hitSlop={10}
            >
              <Text variant="caption" weight="700">
                Game Day →
              </Text>
            </Pressable>
          ) : null}
        </View>
      )}
      ItemSeparatorComponent={() => <View style={{ height: 14 }} />}
      renderItem={({ item: t, section }) => (
        <TeamRow
          team={t}
          sparkline
          sellOnly={!canBuyAt(t.price)}
          // "Playing soon" is about the next game, so its countdown shows.
          showLock={cares(t.id) || section.key === 'today'}
        />
      )}
    />
  )
}
