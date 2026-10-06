import {
  coinsLabel,
  formatCoins,
  LOGO_PATHS,
  LOGO_TRANSFORM,
  LOGO_VIEWBOX,
  type TypeVariant,
} from '@sporty/brand'
import { View } from 'react-native'
import Svg, { G, Path } from 'react-native-svg'

import { Text } from '@/components/text'
import type { Weight } from '@/theme/fonts'
import { useTheme } from '@/theme/theme'

const ASPECT = 1321 / 1520

/** The Sporty Coins glyph: the logo mark in one flat color. */
export function Coin({ size, color }: { size: number; color?: string }) {
  const { c } = useTheme()
  const fill = color ?? c.coin
  return (
    <Svg
      width={size * ASPECT}
      height={size}
      viewBox={LOGO_VIEWBOX}
      accessible={false}
    >
      <G transform={LOGO_TRANSFORM}>
        {LOGO_PATHS.map((p, i) => (
          <Path key={i} d={p.d} fill={fill} />
        ))}
      </G>
    </Svg>
  )
}

interface CoinsProps {
  value: number
  variant?: TypeVariant
  weight?: Weight
  /** Number color (gain/loss for changes). The glyph stays coin-colored. */
  color?: string
  /** Glyph color override — white on team-colored or ink surfaces. */
  coinColor?: string
  signed?: boolean
  decimals?: number
}

/** An amount of Sporty Coins: glyph + number. Never "$". */
export function Coins({
  value,
  variant = 'body',
  weight,
  color,
  coinColor,
  signed,
  decimals,
}: CoinsProps) {
  const sizes: Record<TypeVariant, number> = {
    display: 64,
    hero: 46,
    title: 28,
    headline: 20,
    body: 16,
    label: 15,
    caption: 13,
    mono: 13,
    overline: 11,
  }
  const glyph = sizes[variant] * 0.78
  // Tight display line heights (64/64) clip Onest's tall figures; give the
  // sign and digits the same roomy line box so they center with the glyph.
  const line = { lineHeight: Math.round(sizes[variant] * 1.2) }
  const formatted = formatCoins(value, { signed, decimals })
  const sign =
    formatted.startsWith('+') || formatted.startsWith('−') ? formatted[0] : ''
  const digits = sign ? formatted.slice(1) : formatted

  return (
    <View
      accessible
      accessibilityLabel={coinsLabel(value)}
      style={{ flexDirection: 'row', alignItems: 'center', gap: glyph * 0.1 }}
    >
      {sign ? (
        <Text variant={variant} weight={weight} color={color} style={line}>
          {sign}
        </Text>
      ) : null}
      <Coin size={glyph} color={coinColor} />
      <Text variant={variant} weight={weight} color={color} style={line}>
        {digits}
      </Text>
    </View>
  )
}
