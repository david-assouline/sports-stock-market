import { useId } from 'react'

import {
  CREST_HEX_PATH,
  CREST_SKEW_DEGREES,
  CREST_TOP_CLIP_PATH,
  CREST_VIEWBOX,
  crestColors,
  crestColorsOnTeamColor,
  crestFontSize,
} from './brand'

/** The app's team crest ("varsity hex"), same geometry and colors. */
export function Crest({
  ticker,
  color,
  secondary,
  size,
  onTeamColor = false,
}: {
  ticker: string
  color: string
  secondary?: string | null
  size: number
  onTeamColor?: boolean
}) {
  const { body, accent, outline, text } = (
    onTeamColor ? crestColorsOnTeamColor : crestColors
  )(color, secondary)
  const clip = `crest-${useId().replace(/[^a-zA-Z0-9-]/g, '')}`
  const label = ticker.slice(0, 3)
  const fontSize = crestFontSize(label)
  const baseline = 47 + fontSize * 0.36
  const skew = `translate(50 47) skewX(${CREST_SKEW_DEGREES}) translate(-50 -47)`
  const t = {
    x: 50,
    y: baseline,
    textAnchor: 'middle' as const,
    fontFamily: 'Onest',
    fontWeight: 700,
    fontSize,
    letterSpacing: -1,
  }
  return (
    <svg width={size} height={size} viewBox={CREST_VIEWBOX}>
      <defs>
        <clipPath id={clip}>
          <path d={CREST_TOP_CLIP_PATH} />
        </clipPath>
      </defs>
      <path
        d={CREST_HEX_PATH}
        fill={accent}
        stroke={accent}
        strokeWidth={4}
        strokeLinejoin="round"
      />
      <path
        d={CREST_HEX_PATH}
        fill={body}
        stroke={body}
        strokeWidth={4}
        strokeLinejoin="round"
        clipPath={`url(#${clip})`}
      />
      <g transform={skew}>
        {outline ? (
          <text
            {...t}
            fill={outline}
            stroke={outline}
            strokeWidth={6}
            strokeLinejoin="round"
          >
            {label}
          </text>
        ) : null}
        <text {...t} fill={text}>
          {label}
        </text>
      </g>
    </svg>
  )
}
