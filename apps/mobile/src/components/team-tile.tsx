import { accessibleTeamColor, radius } from '@sporty/brand'
import { View } from 'react-native'

import { Text } from '@/components/text'

/** Team avatar: a 12px-radius square in the team's (contrast-safe) color. */
export function TeamTile({
  ticker,
  color,
  size = 40,
}: {
  ticker: string
  color: string
  size?: number
}) {
  return (
    <View
      accessibilityLabel={`${ticker} team`}
      style={{
        width: size,
        height: size,
        borderRadius: radius.avatar,
        backgroundColor: accessibleTeamColor(color),
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Text
        variant="caption"
        weight="800"
        color="#FFFFFF"
        style={{ fontSize: size * 0.3 }}
      >
        {ticker.slice(0, 3)}
      </Text>
    </View>
  )
}
