import { LOGO_PATHS, LOGO_TRANSFORM, LOGO_VIEWBOX } from '@sporty/brand'
import Svg, { G, Path } from 'react-native-svg'

/** The full two-tone hex S. Unchanged from the original mark. */
export function Logo({ size = 28 }: { size?: number }) {
  return (
    <Svg
      width={size * (1321 / 1520)}
      height={size}
      viewBox={LOGO_VIEWBOX}
      accessibilityLabel="Sporty Stocks"
    >
      <G transform={LOGO_TRANSFORM}>
        {LOGO_PATHS.map((p, i) => (
          <Path key={i} d={p.d} fill={p.fill} />
        ))}
      </G>
    </Svg>
  )
}
