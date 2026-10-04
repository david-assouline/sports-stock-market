import { formatPercent, radius, unrealizedPnl } from '@sporty/brand'
import { View } from 'react-native'

import { Coins } from '@/components/coin'
import { Text } from '@/components/text'
import { useTheme } from '@/theme/theme'

/** Same cost-basis calculation and explicit label on every owned position. */
export function UnrealizedPnl({
  value,
  cost,
  compact = false,
  showLabel = true,
}: {
  value: number
  cost: number
  compact?: boolean
  showLabel?: boolean
}) {
  const { c } = useTheme()
  const pnl = unrealizedPnl(value, cost)
  const color = pnl.amount > 0 ? c.gain : pnl.amount < 0 ? c.loss : c.text2

  return (
    <View
      style={
        compact
          ? { alignItems: 'flex-end', gap: 2 }
          : {
              backgroundColor: c.surface,
              borderRadius: radius.card,
              padding: 16,
              gap: 6,
            }
      }
    >
      {showLabel ? (
        <Text variant="overline" color={c.text3}>
          Unrealized P&amp;L
        </Text>
      ) : null}
      <View
        style={{
          flexDirection: 'row',
          flexWrap: 'wrap',
          alignItems: 'center',
          gap: 6,
        }}
      >
        <Coins
          value={pnl.amount}
          signed
          decimals={2}
          variant={compact ? 'caption' : 'headline'}
          color={color}
        />
        <Text variant="caption" color={color}>
          ({pnl.percent === null ? '—' : formatPercent(pnl.percent)})
        </Text>
      </View>
    </View>
  )
}
