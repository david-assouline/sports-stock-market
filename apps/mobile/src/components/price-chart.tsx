import { coinsLabel, smoothSeries } from '@sporty/brand'
import * as Haptics from 'expo-haptics'
import { useMemo, useState } from 'react'
import { View } from 'react-native'
import { LineGraph, type GraphPoint } from 'react-native-graph'
import { useReducedMotion } from 'react-native-reanimated'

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
  /** Just the line: no axes, grid or readout (the Home hero shows it). */
  bare?: boolean
  /** The real point under the finger while scrubbing, then null. */
  onSelect?: (point: PricePoint | null) => void
  /** What the chart shows, for screen readers. */
  label?: string
}

const AXES = { y: 40, x: 22, tooltip: 44 }
const NO_AXES = { y: 0, x: 0, tooltip: 0 }
// Must match the LineGraph paddings: the axis labels use the same maths.
const H_PAD = 14
const V_PAD = 14
const Y_TICKS = 4
const X_TICKS = 4
const SAMPLES = 90

/** Linear resample onto `n` evenly spaced times. */
function evenly(pts: PricePoint[], n: number): GraphPoint[] {
  const a = pts[0]
  const b = pts[pts.length - 1]
  if (!a || !b || pts.length < 2) return []
  const out: GraphPoint[] = []
  let j = 0
  for (let i = 0; i < n; i++) {
    const t = a.t + ((b.t - a.t) * i) / (n - 1)
    while (j < pts.length - 2 && (pts[j + 1]?.t ?? Infinity) < t) j++
    const p = pts[j]!
    const q = pts[j + 1] ?? p
    const f =
      q.t === p.t ? 0 : Math.min(1, Math.max(0, (t - p.t) / (q.t - p.t)))
    out.push({ date: new Date(t), value: p.price + (q.price - p.price) * f })
  }
  return out
}

/** The real data point closest in time (the readout shows real prices). */
function nearest(pts: PricePoint[], t: number): PricePoint | undefined {
  let best = pts[0]
  for (const p of pts)
    if (best && Math.abs(p.t - t) < Math.abs(best.t - t)) best = p
  return best
}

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
 * Team price chart (react-native-graph on Skia): smoothed line with a
 * team-colored gradient, a pulsing dot on the current price, prices on the
 * left and dates along the bottom. Hold and drag to read any point; the
 * readout shows the real (unsmoothed) price at that time.
 */
export function PriceChart({
  data,
  width,
  height,
  color,
  showTime = false,
  bare = false,
  onSelect,
  label = 'Price',
}: PriceChartProps) {
  const { c } = useTheme()
  const reduceMotion = useReducedMotion()
  const [active, setActive] = useState<PricePoint | null>(null)
  const { y: Y_AXIS, x: X_AXIS, tooltip: TOOLTIP } = bare ? NO_AXES : AXES

  const smooth = useMemo(() => smoothSeries(data), [data])
  // react-native-graph assumes evenly spaced points and skips the rest, so
  // the smoothed line is resampled onto an even time grid first.
  const points = useMemo<GraphPoint[]>(() => evenly(smooth, SAMPLES), [smooth])

  const first = data[0]
  const last = data[data.length - 1]
  if (!first || !last || data.length < 2) return null

  const plotW = width - Y_AXIS
  const plotH = height - TOOLTIP - X_AXIS
  const values = points.map((p) => p.value)
  const lo = Math.min(...values)
  const hi = Math.max(...values)
  // A flat line still needs a visible band to sit in.
  const margin = (hi - lo) * 0.12 || hi * 0.05 || 1
  const min = lo - margin
  const max = hi + margin
  const t0 = first.t
  const tSpan = last.t - first.t || 1

  const y = (v: number) =>
    TOOLTIP + V_PAD + (1 - (v - min) / (max - min)) * (plotH - V_PAD * 2)
  const x = (t: number) =>
    Y_AXIS + H_PAD + ((t - t0) / tSpan) * (plotW - H_PAD * 2)

  const yTicks =
    hi === lo
      ? [lo]
      : Array.from(
          { length: Y_TICKS },
          (_, i) => lo + ((hi - lo) * i) / (Y_TICKS - 1)
        )
  const xTicks = Array.from(
    { length: X_TICKS },
    (_, i) => t0 + (tSpan * i) / (X_TICKS - 1)
  )

  const select = (p: GraphPoint) => {
    const real = nearest(data, p.date.getTime())
    if (!real || real.t === active?.t) return
    setActive(real)
    onSelect?.(real)
    Haptics.selectionAsync().catch(() => {})
  }

  const tooltipW = 150
  const tooltipLeft = active
    ? Math.min(Math.max(x(active.t) - tooltipW / 2, Y_AXIS), width - tooltipW)
    : 0

  const summary = `${label} chart from ${formatDay(first.t)}, ${coinsLabel(
    first.price
  )}, to ${formatDay(last.t)}, ${coinsLabel(last.price)}`

  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={summary}
      style={{ width, height }}
    >
      {bare
        ? null
        : yTicks.map((v) => (
            <View
              key={`g${v}`}
              style={{
                position: 'absolute',
                left: Y_AXIS,
                right: 0,
                top: y(v),
                height: 1,
                backgroundColor: c.line,
              }}
            />
          ))}
      {bare ? null : (
        <View
          style={{
            position: 'absolute',
            left: Y_AXIS,
            right: 0,
            top: TOOLTIP + plotH,
            height: 1,
            backgroundColor: c.text3,
            opacity: 0.5,
          }}
        />
      )}

      <LineGraph
        animated={!reduceMotion}
        points={points}
        color={color}
        gradientFillColors={[`${color}55`, `${color}00`]}
        lineThickness={3}
        range={{ y: { min, max } }}
        horizontalPadding={H_PAD}
        verticalPadding={V_PAD}
        enablePanGesture
        panGestureDelay={120}
        enableIndicator
        indicatorPulsating={!reduceMotion}
        onPointSelected={select}
        onGestureEnd={() => {
          setActive(null)
          onSelect?.(null)
        }}
        style={{
          position: 'absolute',
          left: Y_AXIS,
          top: TOOLTIP,
          width: plotW,
          height: plotH,
        }}
      />

      {bare
        ? null
        : yTicks.map((v) => (
            <Text
              key={`y${v}`}
              variant="mono"
              color={c.text3}
              numberOfLines={1}
              adjustsFontSizeToFit
              align="right"
              style={{
                position: 'absolute',
                left: 0,
                width: Y_AXIS - 8,
                top: y(v) - 8,
                fontSize: 10,
              }}
            >
              {v.toFixed(2)}
            </Text>
          ))}

      {bare
        ? null
        : xTicks.map((t, i) => (
            <Text
              key={`x${i}`}
              variant="mono"
              color={c.text3}
              numberOfLines={1}
              align={i === 0 ? 'left' : i === X_TICKS - 1 ? 'right' : 'center'}
              style={{
                position: 'absolute',
                top: TOOLTIP + plotH + 5,
                width: 64,
                left:
                  i === 0 ? Y_AXIS : i === X_TICKS - 1 ? width - 64 : x(t) - 32,
                fontSize: 10,
              }}
            >
              {formatDay(t)}
            </Text>
          ))}

      {active && !bare ? (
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
          <Coins value={active.price} variant="label" decimals={2} />
          <Text variant="mono" color={c.text3} style={{ fontSize: 11 }}>
            {formatWhen(active.t, showTime)}
          </Text>
        </View>
      ) : null}
    </View>
  )
}
