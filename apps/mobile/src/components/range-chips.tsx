import { radius } from '@sporty/brand'
import { Pressable, View } from 'react-native'

import { Text } from '@/components/text'
import type { ChartRange } from '@/lib/chart-range'
import { useTheme } from '@/theme/theme'

/** The 1W / 1M / 3M / All row under a chart. */
export function RangeChips({
  ranges,
  value,
  onChange,
  tint,
  onTint = '#FFFFFF',
}: {
  ranges: readonly ChartRange[]
  /** The selected range's label. */
  value: string
  onChange: (range: ChartRange) => void
  /** Selected chip background. */
  tint: string
  onTint?: string
}) {
  const { c } = useTheme()
  return (
    <View style={{ flexDirection: 'row', gap: 8 }}>
      {ranges.map((r) => {
        const selected = r.label === value
        return (
          <Pressable
            key={r.label}
            accessibilityRole="button"
            accessibilityLabel={r.spoken}
            accessibilityState={{ selected }}
            onPress={() => onChange(r)}
            // 36pt chip, 44pt touch target.
            hitSlop={{ top: 4, bottom: 4 }}
            style={{
              minWidth: 56,
              minHeight: 36,
              alignItems: 'center',
              justifyContent: 'center',
              borderRadius: radius.chip,
              backgroundColor: selected ? tint : 'transparent',
            }}
          >
            <Text
              variant="mono"
              weight="700"
              color={selected ? onTint : c.text3}
            >
              {r.label}
            </Text>
          </Pressable>
        )
      })}
    </View>
  )
}
