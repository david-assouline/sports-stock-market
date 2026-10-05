import { accessibleChartColor, formatPercent, radius } from '@sporty/brand'
import { useState } from 'react'
import { View } from 'react-native'
import Svg, { Circle, Path } from 'react-native-svg'

import { TeamTile } from '@/components/team-tile'
import { Text } from '@/components/text'
import {
  buildBreakdown,
  placeLabels,
  type BreakdownInput,
  type BreakdownSlice,
} from '@/lib/holdings-breakdown'
import { useTheme } from '@/theme/theme'

export type { BreakdownInput } from '@/lib/holdings-breakdown'

const LABEL_W = 66
const LABEL_H = 28
const TILE = 20
const MAX_RADIUS = 92
const STROKE = 18
/** Gap between slices, in degrees on each side. */
const GAP = 1.2

/**
 * Ring of what a player holds: one slice per team in its color, each
 * labelled with its crest and share of the teams' value, and the open
 * return on those teams in the middle.
 */
export function HoldingsRing({
  holdings,
  cost,
}: {
  holdings: BreakdownInput[]
  /** Cost basis of the same holdings, for the return in the middle. */
  cost: number
}) {
  const { c } = useTheme()
  const [width, setWidth] = useState(0)
  const slices = buildBreakdown(holdings)
  if (!slices.length) return null

  const value = slices.reduce((sum, s) => sum + s.value, 0)
  const ret = cost > 0 ? ((value - cost) / cost) * 100 : null
  const up = ret !== null && ret > 0
  const down = ret !== null && ret < 0

  const outer = Math.max(56, Math.min(MAX_RADIUS, width / 2 - LABEL_W - 8))
  const mid = outer - STROKE / 2
  const height = outer * 2 + LABEL_H * 2 + 8
  const cx = width / 2
  const cy = height / 2
  const spots = placeLabels(slices, {
    cx,
    cy,
    radius: outer,
    labelHeight: LABEL_H,
    height,
  })

  const colorOf = (s: BreakdownSlice) =>
    s.team ? accessibleChartColor(s.team.color, c.surface) : c.text3

  const summary = slices
    .map((s) => `${s.team ? s.team.teamName : 'Other teams'} ${s.pct}%`)
    .join(', ')

  return (
    <View
      style={{
        backgroundColor: c.surface,
        borderRadius: radius.card,
        padding: 16,
        gap: 6,
      }}
    >
      <Text variant="overline" color={c.text3}>
        Breakdown
      </Text>
      <View
        accessible
        accessibilityLabel={`Holdings breakdown: ${summary}`}
        onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
        style={{ height }}
      >
        {width > 0 ? (
          <>
            <Svg width={width} height={height}>
              {slices.length === 1 ? (
                <Circle
                  cx={cx}
                  cy={cy}
                  r={mid}
                  stroke={colorOf(slices[0]!)}
                  strokeWidth={STROKE}
                  fill="none"
                />
              ) : (
                slices.map((s) => (
                  <Path
                    key={s.key}
                    d={arc(cx, cy, mid, s.start, s.end)}
                    stroke={colorOf(s)}
                    strokeWidth={STROKE}
                    fill="none"
                  />
                ))
              )}
            </Svg>

            <View
              pointerEvents="none"
              style={{
                position: 'absolute',
                left: cx - (mid - STROKE / 2),
                top: cy - (mid - STROKE / 2),
                width: (mid - STROKE / 2) * 2,
                height: (mid - STROKE / 2) * 2,
                alignItems: 'center',
                justifyContent: 'center',
                gap: 4,
              }}
            >
              {ret !== null ? (
                <View
                  style={{
                    paddingHorizontal: 8,
                    paddingVertical: 3,
                    borderRadius: radius.chip,
                    backgroundColor: up ? c.gainSoft : down ? c.lossSoft : c.bg,
                  }}
                >
                  <Text
                    variant="label"
                    weight="700"
                    color={up ? c.gain : down ? c.loss : c.text}
                  >
                    {formatPercent(ret)}
                  </Text>
                </View>
              ) : null}
              <Text variant="caption" color={c.text3}>
                {ret !== null ? 'Unrealized' : 'Teams held'}
              </Text>
            </View>

            {slices.map((s, i) => {
              const spot = spots[i]
              if (!spot) return null
              return (
                <View
                  key={s.key}
                  pointerEvents="none"
                  style={{
                    position: 'absolute',
                    top: spot.y - LABEL_H / 2,
                    left: spot.side === 'right' ? spot.x : spot.x - LABEL_W,
                    width: LABEL_W,
                    height: LABEL_H,
                    flexDirection: 'row',
                    justifyContent:
                      spot.side === 'right' ? 'flex-start' : 'flex-end',
                  }}
                >
                  <SliceLabel slice={s} />
                </View>
              )
            })}
          </>
        ) : null}
      </View>
    </View>
  )
}

function SliceLabel({ slice }: { slice: BreakdownSlice }) {
  const { c } = useTheme()
  const team = slice.team
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
        paddingLeft: 4,
        paddingRight: 8,
        borderRadius: radius.pill,
        backgroundColor: c.bg,
      }}
    >
      {team ? (
        <TeamTile
          ticker={team.ticker}
          color={team.color}
          league={team.league}
          secondary={team.secondary}
          size={TILE}
        />
      ) : (
        // The folded tail: a dot in the same grey as its slice.
        <View
          style={{
            width: TILE,
            height: TILE,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <View
            style={{
              width: 12,
              height: 12,
              borderRadius: 6,
              backgroundColor: c.text3,
            }}
          />
        </View>
      )}
      <Text variant="mono" weight="600" color={c.text2}>
        {slice.pct}%
      </Text>
    </View>
  )
}

/** SVG arc along the ring's centre line, with a small gap at each end. */
function arc(
  cx: number,
  cy: number,
  r: number,
  start: number,
  end: number
): string {
  const gap = Math.min(GAP, (end - start) / 4)
  const a0 = ((start + gap) * Math.PI) / 180
  const a1 = ((end - gap) * Math.PI) / 180
  const x0 = cx + r * Math.sin(a0)
  const y0 = cy - r * Math.cos(a0)
  const x1 = cx + r * Math.sin(a1)
  const y1 = cy - r * Math.cos(a1)
  const large = a1 - a0 > Math.PI ? 1 : 0
  return `M ${x0} ${y0} A ${r} ${r} 0 ${large} 1 ${x1} ${y1}`
}
