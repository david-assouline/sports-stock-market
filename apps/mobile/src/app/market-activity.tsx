import { useState } from 'react'
import { Pressable, View } from 'react-native'

import {
  ActivityFilters,
  MarketActivityList,
} from '@/components/market-activity'
import { Text } from '@/components/text'
import { BackHeader, Screen } from '@/components/ui'
import { type ActivityScope, useMarketActivity } from '@/lib/market-activity'
import { useTheme } from '@/theme/theme'

export default function MarketActivityScreen() {
  const { c } = useTheme()
  const [scope, setScope] = useState<ActivityScope>('everyone')
  const [limit, setLimit] = useState(20)
  const query = useMarketActivity(scope, limit)
  return (
    <Screen refreshing={query.refreshing} onRefresh={query.refresh}>
      <BackHeader title="Around the market" />
      <Text variant="caption" color={c.text3}>
        Recent trades across Sporty Stocks
      </Text>
      <ActivityFilters
        scope={scope}
        onChange={(s) => {
          setScope(s)
          setLimit(20)
        }}
      />
      <MarketActivityList query={query} scope={scope} />
      {query.data?.hasMore && limit < 25 ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Show more market activity"
          onPress={() => setLimit(25)}
          style={{
            minHeight: 48,
            justifyContent: 'center',
            alignItems: 'center',
          }}
        >
          <Text variant="label" weight="700">
            Show more
          </Text>
        </Pressable>
      ) : null}
      {limit >= 25 && query.data?.hasMore ? (
        <View>
          <Text variant="caption" color={c.text3}>
            Showing the 25 latest highlights.
          </Text>
        </View>
      ) : null}
    </Screen>
  )
}
