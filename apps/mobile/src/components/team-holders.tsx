import { coinsLabel, formatPercent } from '@sporty/brand'
import { router } from 'expo-router'
import { Pressable, View } from 'react-native'

import { Coins } from '@/components/coin'
import { Text } from '@/components/text'
import { Avatar, StateNote } from '@/components/ui'
import { useRequireAccount } from '@/lib/return-to'
import { useTeamHolders } from '@/lib/team-holders'
import { useTheme } from '@/theme/theme'

/** The five largest current positions, with cost basis and unrealized return. */
export function TeamHolders({ teamId }: { teamId: string }) {
  const { c } = useTheme()
  const holders = useTeamHolders(teamId)
  const requireAccount = useRequireAccount('holders')

  return (
    <View
      testID="team-top-holders"
      style={{
        gap: 14,
      }}
    >
      <View style={{ gap: 4 }}>
        <Text variant="headline" weight="700">
          Top 5 holders
        </Text>
        <Text variant="caption" color={c.text3}>
          Position value · unrealized return
        </Text>
      </View>
      <StateNote
        loading={holders.loading}
        error={holders.error}
        stale={!!holders.data}
        empty={holders.data?.length === 0 ? 'No holders yet.' : undefined}
        onRetry={holders.refresh}
        retrying={holders.refreshing}
      />
      {holders.data?.map((holder) => {
        const gain =
          holder.gainPct === null ? '—' : formatPercent(holder.gainPct)
        const gainColor =
          holder.gainPct !== null && holder.gainPct > 0
            ? c.gain
            : holder.gainPct !== null && holder.gainPct < 0
              ? c.loss
              : c.text2

        return (
          <Pressable
            key={holder.userId}
            accessibilityRole="button"
            accessibilityLabel={`${holder.username}, rank ${holder.rank}, ${holder.quantity} shares, position value ${coinsLabel(holder.value)}, average purchase price ${coinsLabel(holder.averageCost)}, unrealized gain ${holder.gainPct === null ? 'unavailable' : gain}, open profile`}
            onPress={() => {
              const href = {
                pathname: '/players/[id]' as const,
                params: { id: holder.userId },
              }
              if (requireAccount(href)) router.push(href)
            }}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 10,
              paddingVertical: 8,
              minHeight: 64,
            }}
          >
            <Text variant="caption" color={c.text3} style={{ width: 14 }}>
              {holder.rank}
            </Text>
            <Avatar
              name={holder.username}
              avatarKey={holder.avatarKey}
              userId={holder.userId}
              size={36}
            />
            <View style={{ flex: 1, gap: 3 }}>
              <Text variant="label" weight="600" numberOfLines={1}>
                {holder.username}
              </Text>
              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 3,
                  flexWrap: 'wrap',
                }}
              >
                <Text variant="caption" color={c.text3}>
                  {holder.quantity.toLocaleString()} shares ·
                </Text>
                <Text variant="caption" color={c.text3}>
                  Avg{' '}
                </Text>
                <Coins
                  value={holder.averageCost}
                  variant="caption"
                  color={c.text3}
                  decimals={2}
                />
              </View>
            </View>
            <View style={{ alignItems: 'flex-end', gap: 3 }}>
              <Coins
                value={holder.value}
                variant="label"
                weight="600"
                decimals={2}
              />
              <Text variant="caption" color={gainColor}>
                {gain}
              </Text>
            </View>
          </Pressable>
        )
      })}
    </View>
  )
}
