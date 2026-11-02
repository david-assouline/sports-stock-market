import Svg, { Circle, Line, Path } from 'react-native-svg'

interface LineChartProps {
  data: number[]
  width: number
  height: number
  color: string
  /** Dashed reference line (period open). Defaults to the first value. */
  baseline?: number
  baselineColor?: string
  /** Spoken summary; without one the chart is decoration and hidden. */
  accessibilityLabel?: string
}

/** Brand chart: one line, dashed baseline, end dot. No gradient fills. */
export function LineChart({
  data,
  width,
  height,
  color,
  baseline,
  baselineColor,
  accessibilityLabel,
}: LineChartProps) {
  if (data.length < 2) return null
  const pad = 6
  const min = Math.min(...data, baseline ?? Infinity)
  const max = Math.max(...data, baseline ?? -Infinity)
  const span = max - min || 1
  const x = (i: number) => (i / (data.length - 1)) * (width - pad * 2) + pad
  const y = (v: number) =>
    height - pad - ((v - min) / span) * (height - pad * 2)
  const d = data
    .map(
      (v, i) => `${i === 0 ? 'M' : 'L'}${x(i).toFixed(1)} ${y(v).toFixed(1)}`
    )
    .join(' ')
  const base = y(baseline ?? data[0] ?? 0)
  const last = data[data.length - 1] ?? 0

  return (
    <Svg
      width={width}
      height={height}
      {...(accessibilityLabel
        ? {
            accessible: true,
            accessibilityRole: 'image' as const,
            accessibilityLabel,
          }
        : {
            accessibilityElementsHidden: true,
            importantForAccessibility: 'no-hide-descendants' as const,
          })}
    >
      <Line
        x1={0}
        x2={width}
        y1={base}
        y2={base}
        stroke={baselineColor ?? color}
        strokeOpacity={0.35}
        strokeDasharray="2 5"
      />
      <Path
        d={d}
        stroke={color}
        strokeWidth={2.5}
        fill="none"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
      <Circle cx={x(data.length - 1)} cy={y(last)} r={4.5} fill={color} />
    </Svg>
  )
}
