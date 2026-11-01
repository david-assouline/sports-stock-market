import Svg, { Circle, Path, Rect } from 'react-native-svg'

export type IconName =
  | 'home'
  | 'market'
  | 'shop'
  | 'ranks'
  | 'profile'
  | 'search'
  | 'bell'
  | 'flame'
  | 'trophy'
  | 'badge'
  | 'gift'
  | 'lock'
  | 'check'
  | 'chevron-right'
  | 'moon'
  | 'sun'
  | 'share'
  | 'eye'
  | 'eye-off'
  | 'snowflake'
  | 'star'

interface IconProps {
  name: IconName
  size?: number
  color: string
  /** Filled variant for the active tab. */
  filled?: boolean
  strokeWidth?: number
}

/** Brand icons: 24px grid, 2px round stroke (Lucide geometry). */
export function Icon({
  name,
  size = 24,
  color,
  filled = false,
  strokeWidth = 2,
}: IconProps) {
  const p = {
    stroke: color,
    strokeWidth,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    fill: 'none',
  }
  const fill = filled ? color : 'none'

  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      {name === 'home' && (
        <Path {...p} fill={fill} d="M3 10.5 12 3l9 7.5V21h-6v-6H9v6H3z" />
      )}
      {name === 'gift' && (
        <>
          <Rect {...p} x={3} y={8} width={18} height={4} rx={1} />
          <Path {...p} d="M12 8v13M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7" />
          <Path
            {...p}
            d="M7.5 8a2.5 2.5 0 0 1 0-5A4.8 8 0 0 1 12 8a4.8 8 0 0 1 4.5-5 2.5 2.5 0 0 1 0 5"
          />
        </>
      )}
      {name === 'market' && <Path {...p} d="M3 17l6-6 4 4 8-8M15 7h6v6" />}
      {name === 'shop' && (
        <>
          <Path {...p} fill={fill} d="M5 8h14l-1.2 13H6.2z" />
          <Path {...p} d="M9 8V6a3 3 0 0 1 6 0v2" />
        </>
      )}
      {name === 'ranks' && (
        <Path
          {...p}
          fill={fill}
          d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0V4zM17 5h3v2a3 3 0 0 1-3 3M7 5H4v2a3 3 0 0 0 3 3"
        />
      )}
      {name === 'profile' && (
        <>
          <Circle {...p} fill={fill} cx={12} cy={8} r={4} />
          <Path {...p} d="M4 21c1-4 4-6 8-6s7 2 8 6" />
        </>
      )}
      {name === 'search' && (
        <>
          <Circle {...p} cx={11} cy={11} r={7} />
          <Path {...p} d="m20 20-4-4" />
        </>
      )}
      {name === 'bell' && (
        <Path {...p} d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10 21h4" />
      )}
      {name === 'flame' && (
        <Path
          {...p}
          d="M12 2c1 4 5 5 5 10a5 5 0 0 1-10 0c0-3 2-4 2-7 2 1 3 2 3 4"
        />
      )}
      {name === 'trophy' && (
        <Path
          {...p}
          d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0V4zM17 5h3v2a3 3 0 0 1-3 3M7 5H4v2a3 3 0 0 0 3 3"
        />
      )}
      {name === 'badge' && (
        <>
          <Circle {...p} cx={12} cy={9} r={6} />
          <Path {...p} d="M8.5 14 7 22l5-3 5 3-1.5-8" />
        </>
      )}
      {name === 'check' && <Path {...p} d="M20 6 9 17l-5-5" />}
      {name === 'lock' && (
        <>
          <Rect {...p} x={5} y={11} width={14} height={10} rx={2} />
          <Path {...p} d="M8 11V7a4 4 0 0 1 8 0v4" />
        </>
      )}
      {name === 'chevron-right' && <Path {...p} d="m9 6 6 6-6 6" />}
      {name === 'star' && (
        <Path
          {...p}
          fill={fill}
          d="M12 2.5l2.94 5.96 6.56.95-4.75 4.63 1.12 6.54L12 17.5l-5.87 3.08 1.12-6.54L2.5 9.41l6.56-.95z"
        />
      )}
      {name === 'moon' && (
        <Path {...p} d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5z" />
      )}
      {name === 'share' && (
        <Path
          {...p}
          d="M12 3v12M8 7l4-4 4 4M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7"
        />
      )}
      {name === 'eye' && (
        <>
          <Path
            {...p}
            d="M2.06 12.35a1 1 0 0 1 0-.7 10.75 10.75 0 0 1 19.88 0 1 1 0 0 1 0 .7 10.75 10.75 0 0 1-19.88 0"
          />
          <Circle {...p} cx={12} cy={12} r={3} />
        </>
      )}
      {name === 'eye-off' && (
        <Path
          {...p}
          d="M10.73 5.08a10.74 10.74 0 0 1 11.2 6.57 1 1 0 0 1 0 .7 10.75 10.75 0 0 1-1.44 2.49M14.08 14.16a3 3 0 0 1-4.24-4.24M17.48 17.5a10.75 10.75 0 0 1-15.42-5.15 1 1 0 0 1 0-.7 10.75 10.75 0 0 1 4.45-5.14M2 2l20 20"
        />
      )}
      {name === 'snowflake' && (
        <Path
          {...p}
          d="M2 12h20M12 2v20M20 16l-4-4 4-4M4 8l4 4-4 4M16 4l-4 4-4-4M8 20l4-4 4 4"
        />
      )}
      {name === 'sun' && (
        <>
          <Circle {...p} cx={12} cy={12} r={4} />
          <Path
            {...p}
            d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"
          />
        </>
      )}
    </Svg>
  )
}
