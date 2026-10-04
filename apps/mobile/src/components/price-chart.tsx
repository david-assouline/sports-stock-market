import { coinsLabel } from '@sporty/brand'
import * as Haptics from 'expo-haptics'
import { useState } from 'react'
import { View } from 'react-native'
import { Gesture, GestureDetector } from 'react-native-gesture-handler'
import Svg, { Circle, Line, Path } from 'react-native-svg'

import { Coins } from '@/components/coin'
import { Text } from '@/components/text'
import { useTheme } from '@/theme/theme'

export interface PricePoint {
  /** Epoch milliseconds. */
  t: number
  price: number
}

interface PriceChartProps {
  data: PricePoint[]
  width: number
  height: number
  color: string
  /** Show the hour as well as the date (hourly buckets). */
  showTime?: boolean
}

const Y_AXIS = 48
const X_AXIS = 22
const TOOLTIP = 44
const PAD = 6
const TICKS = 3

function formatWhen(t: number, showTime: boolean) {
  return new Date(t).toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    ...(showTime ? { hour: 'numeric' } : {}),
  })
}

function formatDay(t: number) {
  return new Date(t).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
  })
}

/**
 * Team price chart: touch and drag to read the price at any point, with a
 * light price axis on the right and dates along the bottom.
 */
export function PriceChart({
  data,
  width,
  height,
  color,
  showTime = false,
}: PriceChartProps) {
  const { c } = useTheme()
  const [active, setActive] = useState<number | null>(null)

  const first = data[0]
  const last = data[data.length - 1]
  if (!first || !last || data.length < 2) return null

  const plotW = width - Y_AXIS
  const plotTop = TOOLTIP
  const plotH = height - TOOLTIP - X_AXIS

  const prices = data.map((p) => p.price)
  const rawMin = Math.min(...prices)
  const rawMax = Math.max(...prices)
  // A flat line still needs a visible band to sit in.
  const margin = (rawMax - rawMin) * 0.08 || rawMax * 0.05 || 1
  const min = rawMin - margin
  const max = rawMax + margin
  const t0 = first.t
  const tSpan = last.t - first.t || 1

  const x = (t: number) => PAD + ((t - t0) / tSpan) * (plotW - PAD * 2)
  const y = (v: number) =>
    plotTop + PAD + (1 - (v - min) / (max - min)) * (plotH - PAD * 2)

  const pathFor = (pts: PricePoint[]) =>
    pts
      .map(
        (p, i) =>
          `${i === 0 ? 'M' : 'L'}${x(p.t).toFixed(1)} ${y(p.price).toFixed(1)}`
      )
      .join(' ')

  const ticks = Array.from(
    { length: TICKS },
    (_, i) => rawMin + ((rawMax - rawMin) * i) / (TICKS - 1)
  )
  // Collapse duplicate ticks on a flat line.
  const yTicks = rawMax === rawMin ? [rawMin] : ticks
  const xLabels = [first.t, (first.t + last.t) / 2, last.t]

  const nearest = (px: number) => {
    const t = t0 + ((px - PAD) / (plotW - PAD * 2)) * tSpan
    let best = 0
    for (let i = 1; i < data.length; i++) {
      const p = data[i]
      const b = data[best]
      if (p && b && Math.abs(p.t - t) < Math.abs(b.t - t)) best = i
    }
    return best
  }

  const scrubTo = (px: number) => {
    const i = nearest(px)
    if (i !== active) {
      setActive(i)
      Haptics.selectionAsync().catch(() => {})
    }
  }

  const release = () => setActive(null)

  // Horizontal drags scrub straight away; a short hold also starts scrubbing
  // so a still finger works. Vertical drags fall through to the page scroll.
  const drag = Gesture.Pan()
    .runOnJS(true)
    .activeOffsetX([-6, 6])
    .failOffsetY([-12, 12])
    .onStart((e) => scrubTo(e.x))
    .onUpdate((e) => scrubTo(e.x))
    .onFinalize(release)
  const hold = Gesture.Pan()
    .runOnJS(true)
    .activateAfterLongPress(180)
    .onStart((e) => scrubTo(e.x))
    .onUpdate((e) => scrubTo(e.x))
    .onFinalize(release)
  const gesture = Gesture.Race(drag, hold)

  const point = active === null ? undefined : data[active]
  const cursorX = point ? x(point.t) : 0
  const tooltipW = 150
  const tooltipLeft = Math.min(
    Math.max(cursorX - tooltipW / 2, 0),
    plotW - tooltipW
  )

  const summary = `Price chart from ${formatDay(first.t)}, ${coinsLabel(
    first.price
  )}, to ${formatDay(last.t)}, ${coinsLabel(last.price)}`

  return (
    <GestureDetector gesture={gesture}>
      <View
        accessible
        accessibilityRole="image"
        accessibilityLabel={summary}
        style={{ width, height }}
      >
        <Svg width={width} height={height}>
          {yTicks.map((v) => (
            <Line
              key={v}
              x1={0}
              x2={plotW}
              y1={y(v)}
              y2={y(v)}
              stroke={c.line}
              strokeWidth={1}
              strokeDasharray="2 5"
            />
          ))}
          <Line
            x1={0}
            x2={plotW}
            y1={plotTop + plotH}
            y2={plotTop + plotH}
            stroke={c.line}
            strokeWidth={1}
          />
          {point && active !== null ? (
            <>
              <Path
                d={pathFor(data.slice(0, active + 1))}
                stroke={color}
                strokeWidth={2.5}
                fill="none"
                strokeLinejoin="round"
                strokeLinecap="round"
              />
              <Path
                d={pathFor(data.slice(active))}
                stroke={color}
                strokeOpacity={0.3}
                strokeWidth={2.5}
                fill="none"
                strokeLinejoin="round"
                strokeLinecap="round"
              />
              <Line
                x1={cursorX}
                x2={cursorX}
                y1={plotTop}
                y2={plotTop + plotH}
                stroke={c.text3}
                strokeWidth={1}
              />
              <Circle
                cx={cursorX}
                cy={y(point.price)}
                r={5.5}
                fill={color}
                stroke={c.bg}
                strokeWidth={2}
              />
            </>
          ) : (
            <>
              <Path
                d={pathFor(data)}
                stroke={color}
                strokeWidth={2.5}
                fill="none"
                strokeLinejoin="round"
                strokeLinecap="round"
              />
              <Circle cx={x(last.t)} cy={y(last.price)} r={4.5} fill={color} />
            </>
          )}
        </Svg>

        {yTicks.map((v) => (
          <Text
            key={v}
            variant="mono"
            color={c.text3}
            numberOfLines={1}
            adjustsFontSizeToFit
            style={{
              position: 'absolute',
              left: plotW + 6,
              width: Y_AXIS - 6,
              top: y(v) - 8,
              fontSize: 10,
            }}
          >
            {v.toFixed(2)}
          </Text>
        ))}

        {xLabels.map((t, i) => (
          <Text
            key={i}
            variant="mono"
            color={c.text3}
            numberOfLines={1}
            align={i === 0 ? 'left' : i === 1 ? 'center' : 'right'}
            style={{
              position: 'absolute',
              top: plotTop + plotH + 5,
              width: plotW / 3,
              left: (plotW / 3) * i,
              fontSize: 10,
            }}
          >
            {formatDay(t)}
          </Text>
        ))}

        {point ? (
          <View
            pointerEvents="none"
            style={{
              position: 'absolute',
              top: 0,
              left: tooltipLeft,
              width: tooltipW,
              alignItems: 'center',
            }}
          >
            <Coins value={point.price} variant="label" decimals={2} />
            <Text variant="mono" color={c.text3} style={{ fontSize: 11 }}>
              {formatWhen(point.t, showTime)}
            </Text>
          </View>
        ) : null}
      </View>
    </GestureDetector>
  )
}
