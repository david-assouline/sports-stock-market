import {
  CREST_HEX_PATH,
  CREST_SKEW_DEGREES,
  CREST_TOP_CLIP_PATH,
  CREST_VIEWBOX,
  crestColors,
  crestColorsOnTeamColor,
  crestFontSize,
} from '@sporty/brand'
import { useId } from 'react'
import Svg, { ClipPath, Defs, G, Path, Text as SvgText } from 'react-native-svg'

import { useTeamColors } from '@/lib/team-colors'
import { sansFamily } from '@/theme/fonts'

/**
 * Team crest (brand book "varsity hex"): logo hexagon in the team color, a
 * chevron in its second color flush on the bottom point, outlined monogram.
 * Pass `league` so the official second color can be looked up.
 */
export function TeamTile({
  ticker,
  color,
  league,
  secondary,
  onTeamColor = false,
  size = 40,
}: {
  ticker: string
  color: string
  league?: string
  secondary?: string | null
  /** Inverted (white) crest for surfaces filled with the team color. */
  onTeamColor?: boolean
  size?: number
}) {
  const official = useTeamColors(league, ticker)
  const { body, accent, outline, text } = (
    onTeamColor ? crestColorsOnTeamColor : crestColors
  )(official?.primary ?? color, secondary ?? official?.secondary)
  const clipId = `crest-${useId().replace(/[^a-zA-Z0-9-]/g, '')}`
  const label = ticker.slice(0, 3)
  const fontSize = crestFontSize(label)
  const baseline = 47 + fontSize * 0.36
  const skew = `translate(50 47) skewX(${CREST_SKEW_DEGREES}) translate(-50 -47)`

  return (
    <Svg
      width={size}
      height={size}
      viewBox={CREST_VIEWBOX}
      accessibilityLabel={`${ticker} team`}
    >
      <Defs>
        <ClipPath id={clipId}>
          <Path d={CREST_TOP_CLIP_PATH} />
        </ClipPath>
      </Defs>
      <Path
        d={CREST_HEX_PATH}
        fill={accent}
        stroke={accent}
        strokeWidth={4}
        strokeLinejoin="round"
      />
      <Path
        d={CREST_HEX_PATH}
        fill={body}
        stroke={body}
        strokeWidth={4}
        strokeLinejoin="round"
        clipPath={`url(#${clipId})`}
      />
      <G transform={skew}>
        {outline ? (
          <SvgText
            x={50}
            y={baseline}
            textAnchor="middle"
            fontFamily={sansFamily('800')}
            fontSize={fontSize}
            letterSpacing={-1}
            fill={outline}
            stroke={outline}
            strokeWidth={6}
            strokeLinejoin="round"
          >
            {label}
          </SvgText>
        ) : null}
        <SvgText
          x={50}
          y={baseline}
          textAnchor="middle"
          fontFamily={sansFamily('800')}
          fontSize={fontSize}
          letterSpacing={-1}
          fill={text}
        >
          {label}
        </SvgText>
      </G>
    </Svg>
  )
}
