import {
  accessibleTeamColor,
  radius,
  SPORT_EMOJI,
  sportName,
} from '@sporty/brand'
import { Link } from 'expo-router'
import { useMemo, useState } from 'react'
import { Pressable, TextInput, View } from 'react-native'

import { Coins } from '@/components/coin'
import { Icon } from '@/components/icon'
import { TeamRow } from '@/components/team-row'
import { TeamTile } from '@/components/team-tile'
import { Text } from '@/components/text'
import { ChangeChip, Screen, Segmented, StateNote } from '@/components/ui'
import { useMarket } from '@/lib/queries'
import { sansFamily } from '@/theme/fonts'
import { useTheme } from '@/theme/theme'

const LEAGUES = ['All', 'NFL', 'NBA', 'NHL', 'MLB'] as const

export default function MarketScreen() {
  const { c, mode } = useTheme()
  const market = useMarket()
  const [league, setLeague] = useState<(typeof LEAGUES)[number]>('All')
  const [query, setQuery] = useState('')

  const teams = market.data ?? []
  const list = useMemo(() => {
    const q = query.trim().toLowerCase()
    return (market.data ?? [])
      .filter((t) => league === 'All' || t.league === league)
      .filter(
        (t) => !q || `${t.fullName} ${t.ticker}`.toLowerCase().includes(q)
      )
  }, [market.data, league, query])
  const trending = [...teams]
    .sort((a, b) => b.changePct - a.changePct)
    .slice(0, 2)

  return (
    <Screen refreshing={market.refreshing} onRefresh={market.refresh}>
      <Text variant="title" weight="800">
        Market
      </Text>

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
        options={LEAGUES}
        value={league}
        onChange={setLeague}
        labels={SPORT_EMOJI}
        // Screen readers say the sport, never the league name.
        accessibilityLabel={sportName}
      />

      {trending.length === 2 && !query && league === 'All' ? (
        <>
          <Text variant="overline" color={c.text3}>
            Trending today
          </Text>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            {trending.map((t) => (
              <Link
                key={t.id}
                href={{ pathname: '/team/[id]', params: { id: t.id } }}
                asChild
              >
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`${t.fullName}, trending`}
                  style={{
                    flex: 1,
                    borderRadius: radius.card - 2,
                    backgroundColor: accessibleTeamColor(t.color),
                    padding: 14,
                    gap: 10,
                  }}
                >
                  {/* Wraps the chip under the crest when large text leaves no room. */}
                  <View
                    style={{
                      flexDirection: 'row',
                      flexWrap: 'wrap',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: 6,
                    }}
                  >
                    <TeamTile
                      ticker={t.ticker}
                      color={t.color}
                      league={t.league}
                      secondary={t.secondaryColor}
                      onTeamColor
                      size={36}
                    />
                    <ChangeChip pct={t.changePct} onColor />
                  </View>
                  <Coins
                    value={t.price}
                    variant="headline"
                    color="#FFFFFF"
                    coinColor="#FFFFFF"
                    decimals={2}
                  />
                  <Text variant="caption" color="#FFFFFFCC" numberOfLines={1}>
                    {t.teamName}
                  </Text>
                </Pressable>
              </Link>
            ))}
          </View>
        </>
      ) : null}

      <Text variant="overline" color={c.text3}>
        {league === 'All' ? 'All teams' : sportName(league)} · by price
      </Text>
      <StateNote
        loading={market.loading}
        error={market.error}
        onRetry={() => void market.refresh()}
        retrying={market.refreshing}
        stale={market.data !== undefined}
        empty={
          market.data && list.length === 0
            ? `No teams match “${query}”.`
            : undefined
        }
      />
      <View style={{ gap: 14 }}>
        {list.map((t) => (
          <TeamRow key={t.id} team={t} sparkline />
        ))}
      </View>
    </Screen>
  )
}
