import { useState } from 'react'
import { ScrollView, View } from 'react-native'

import { TeamHighlightCard } from '@/components/team-highlight-card'
import { Text } from '@/components/text'
import { Segmented, StateNote } from '@/components/ui'
import { topDailyMovers } from '@/lib/market-movers'
import type { MarketTeam } from '@/lib/queries'
import { useTeamResults } from '@/lib/team-results'
import { teamResultLabel } from '@/lib/team-result-label'
import { useTheme } from '@/theme/theme'

export function MarketMovers({ teams }: { teams: MarketTeam[] | undefined }) {
  const { c } = useTheme()
  const [direction, setDirection] = useState<'up' | 'down'>('up')
  const increases = topDailyMovers(teams ?? [])
  const decreases = topDailyMovers(teams ?? [], 3, 'down')
  const movers = direction === 'up' ? increases : decreases
  const scores = useTeamResults([...increases, ...decreases].map((t) => t.id))
  return (
    <View style={{ gap: 12 }}>
      <View style={{ gap: 3 }}>
        <Text variant="headline">Today’s movers</Text>
        <Text variant="caption" color={c.text3}>
          Biggest price moves over 24 hours
        </Text>
      </View>
      <Segmented
        options={['Increases', 'Decreases']}
        value={direction === 'up' ? 'Increases' : 'Decreases'}
        onChange={(value) =>
          setDirection(value === 'Increases' ? 'up' : 'down')
        }
      />
      {scores.error ? (
        <StateNote
          error="Could not load recent scores."
          onRetry={scores.refresh}
          retrying={scores.refreshing}
          stale
        />
      ) : null}
      {teams === undefined ? (
        <StateNote loading />
      ) : movers.length === 0 ? (
        <StateNote
          empty={
            direction === 'up'
              ? 'No teams are up today.'
              : 'No teams are down today.'
          }
        />
      ) : (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: 10 }}
        >
          {movers.map((team) => (
            <TeamHighlightCard
              key={team.id}
              team={team}
              accessibilityLabel={`View ${team.fullName}, ${direction === 'up' ? 'up' : 'down'} ${Math.abs(team.changePct).toFixed(2)} percent over 24 hours`}
              result={teamResultLabel(
                scores.data?.find((r) => r.team_id === team.id),
                team.fullName,
                teams ?? []
              )}
              scoreState={
                scores.loading ? 'loading' : scores.error ? 'error' : 'empty'
              }
              style={{ flex: 0, width: 166 }}
            />
          ))}
        </ScrollView>
      )}
    </View>
  )
}
