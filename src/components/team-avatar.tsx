import {
  CREST_HEX_PATH,
  CREST_SKEW_DEGREES,
  CREST_TOP_CLIP_PATH,
  CREST_VIEWBOX,
  crestColors,
  crestFontSize,
} from '@sporty/brand'
import { useId } from 'react'

interface TeamAvatarProps {
  ticker: string
  color: string
  /** Official second color (teams.secondary_color); drives the chevron. */
  secondary?: string | null
  logo?: string
  size?: 'sm' | 'md' | 'lg'
  alt?: string
}

const PX = { sm: 32, md: 40, lg: 48 } as const

/**
 * Team crest (brand book "varsity hex"): logo hexagon in the team color, a
 * chevron in its second color flush on the bottom point, outlined monogram.
 * Same geometry and color rules as the app's TeamTile.
 */
export function TeamAvatar({
  ticker,
  color,
  secondary,
  logo,
  size = 'md',
  alt,
}: TeamAvatarProps) {
  const clipId = `crest-${useId().replace(/[^a-zA-Z0-9-]/g, '')}`
  const { body, accent, outline, text } = crestColors(color, secondary)
  const label = (logo || ticker).slice(0, 3)
  const fontSize = crestFontSize(label)
  const baseline = 47 + fontSize * 0.36
  const px = PX[size]

  return (
    <svg
      width={px}
      height={px}
      viewBox={CREST_VIEWBOX}
      role="img"
      aria-label={alt || `${ticker} team`}
      className="shrink-0"
    >
      <defs>
        <clipPath id={clipId}>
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
        clipPath={`url(#${clipId})`}
      />
      <g
        transform={`translate(50 47) skewX(${CREST_SKEW_DEGREES}) translate(-50 -47)`}
        fontFamily="var(--font-onest), system-ui, sans-serif"
        fontWeight={800}
        fontSize={fontSize}
        letterSpacing={-1}
        textAnchor="middle"
      >
        {outline ? (
          <text
            x={50}
            y={baseline}
            fill={outline}
            stroke={outline}
            strokeWidth={6}
            strokeLinejoin="round"
          >
            {label}
          </text>
        ) : null}
        <text x={50} y={baseline} fill={text}>
          {label}
        </text>
      </g>
    </svg>
  )
}
