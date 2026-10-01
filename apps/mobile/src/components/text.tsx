import { type, type TypeVariant } from '@sporty/brand'
import {
  Text as RNText,
  type TextProps as RNTextProps,
  type TextStyle,
} from 'react-native'

import { monoFamily, sansFamily, type Weight } from '@/theme/fonts'
import { useTheme } from '@/theme/theme'

const MONO_VARIANTS: TypeVariant[] = ['mono', 'overline']

export interface TextProps extends RNTextProps {
  variant?: TypeVariant
  weight?: Weight
  color?: string
  /** Force Martian Mono (tickers, % chips, timeframes). */
  mono?: boolean
  align?: TextStyle['textAlign']
}

/** Brand text: Onest everywhere, Martian Mono for tickers and overlines, tabular figures always. */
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
