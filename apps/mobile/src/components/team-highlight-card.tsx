import { accessibleTeamColor, radius } from '@sporty/brand'
import { Link } from 'expo-router'
import { Pressable, View, type ViewStyle } from 'react-native'

import { Coins } from '@/components/coin'
import { TeamTile } from '@/components/team-tile'
import { Text } from '@/components/text'
import { ChangeChip } from '@/components/ui'
import type { MarketTeam } from '@/lib/queries'
import type { teamResultLabel } from '@/lib/team-result-label'

/** Shared by Market trending and Home movers. The team brings the color. */
export function TeamHighlightCard({
  team,
  accessibilityLabel,
  style,
  result,
  scoreState = 'empty',
  movementLabel,
}: {
  team: MarketTeam
  accessibilityLabel?: string
  style?: ViewStyle
  result?: ReturnType<typeof teamResultLabel>
  scoreState?: 'loading' | 'error' | 'empty'
  movementLabel?: string
}) {
  return (
    <Link href={{ pathname: '/team/[id]', params: { id: team.id } }} asChild>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${accessibilityLabel ?? `View ${team.fullName}`}${result ? `, ${result.summary}, ${result.date}` : ''}`}
        style={{
          flex: 1,
          borderRadius: radius.card - 2,
          backgroundColor: accessibleTeamColor(team.color),
          padding: 14,
          gap: 10,
          ...style,
        }}
      >
        {movementLabel ? (
          <Text variant="caption" weight="600" color="#FFFFFF">
            {movementLabel}
          </Text>
        ) : null}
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
            ticker={team.ticker}
            color={team.color}
            league={team.league}
            secondary={team.secondaryColor}
            onTeamColor
            size={36}
          />
          <ChangeChip pct={team.changePct} onColor />
        </View>
        <Coins
          value={team.price}
          variant="headline"
          color="#FFFFFF"
          coinColor="#FFFFFF"
          decimals={2}
        />
        <Text variant="caption" color="#FFFFFFCC" numberOfLines={1}>
          {team.teamName}
        </Text>
        <View style={{ gap: 2 }}>
          <Text variant="caption" color="#FFFFFF" weight="600">
            {result?.summary ??
              (scoreState === 'loading'
                ? 'Loading score…'
                : scoreState === 'error'
                  ? 'Score unavailable'
                  : 'No recent result')}
          </Text>
          {result ? (
            <Text variant="caption" color="#FFFFFFCC">
              {result.date}
            </Text>
          ) : null}
        </View>
      </Pressable>
    </Link>
  )
}
