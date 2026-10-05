import { type, type TypeVariant } from '@sporty/brand'
import {
  Text as RNText,
  type TextProps as RNTextProps,
  type TextStyle,
} from 'react-native'

import { monoFamily, sansFamily, type Weight } from '@/theme/fonts'
import { useTheme } from '@/theme/theme'

// Numbers are always Onest with tabular figures (owner rule, 2026-10-05); the
// `mono` variant is the small figure style for % chips, ranks and chart labels.
// Martian Mono is kept for overlines and an explicit `mono` prop only.
const MONO_VARIANTS: TypeVariant[] = ['overline']

// System font size still applies, but large text is already large and dense
// figures (tickers, % chips, prices) have fixed-width homes, so each variant
// stops growing at a point where layouts still hold.
const MAX_SCALE: Record<TypeVariant, number> = {
  display: 1.1,
  hero: 1.15,
  title: 1.2,
  headline: 1.3,
  body: 1.5,
  label: 1.4,
  caption: 1.5,
  mono: 1.2,
  overline: 1.3,
}

export interface TextProps extends RNTextProps {
  variant?: TypeVariant
  weight?: Weight
  color?: string
  /** Force Martian Mono (codes, like an invite code). Never for numbers. */
  mono?: boolean
  align?: TextStyle['textAlign']
}

/** Brand text: Onest everywhere (all numbers included), Martian Mono for overlines, tabular figures always. */
export function Text({
  variant = 'body',
  weight,
  color,
  mono,
  align,
  style,
  ...rest
}: TextProps) {
  const { c } = useTheme()
  const t = type[variant]
  const w = weight ?? (t.weight as Weight)
  const isMono = mono ?? MONO_VARIANTS.includes(variant)

  return (
    <RNText
      maxFontSizeMultiplier={MAX_SCALE[variant]}
      {...rest}
      style={[
        {
          fontFamily: isMono ? monoFamily(w) : sansFamily(w),
          fontSize: t.size,
          lineHeight: t.line,
          letterSpacing: t.tracking * t.size,
          color: color ?? c.text,
          textAlign: align,
          fontVariant: ['tabular-nums'],
          textTransform: variant === 'overline' ? 'uppercase' : undefined,
        },
        style,
      ]}
    />
  )
}
