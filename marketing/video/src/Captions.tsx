import { interpolate, useCurrentFrame } from 'remotion'

import { FPS, INK } from './brand'
import { font } from './fonts'

export interface Word {
  text: string
  /** Seconds from the start of the ad. */
  start: number
  end: number
}

// Word-timed captions in short chunks (most TikTok views are muted).
// Sits above TikTok's bottom UI and left of its right-hand button column.
const MAX_WORDS = 5

/** Break at commas/full stops, then into chunks of at most MAX_WORDS. */
function phrases(words: Word[]): Word[][] {
  const out: Word[][] = []
  let cur: Word[] = []
  for (const w of words) {
    cur.push(w)
    if (/[,.!?]$/.test(w.text) || cur.length === MAX_WORDS) {
      out.push(cur)
      cur = []
    }
  }
  if (cur.length) out.push(cur)
  return out
}

// An 8-direction shadow ring reads as a solid outline behind the glyphs.
const OUTLINE = [
  [6, 0],
  [-6, 0],
  [0, 6],
  [0, -6],
  [4, 4],
  [-4, 4],
  [4, -4],
  [-4, -4],
]
  .map(([x, y]) => `${x}px ${y}px 0 ${INK}`)
  .concat(`0 8px 24px rgba(12,14,20,0.35)`)
  .join(', ')

/** `lines`: each spoken line's words; chunks never mix two lines. */
export function Captions({ lines }: { lines: Word[][] }) {
  const frame = useCurrentFrame()
  const t = frame / FPS
  const chunks: Word[][] = []
  for (const words of lines) chunks.push(...phrases(words))
  const current = chunks.find(
    (c, i) =>
      t >= c[0]!.start &&
      t < (chunks[i + 1]?.[0]?.start ?? c[c.length - 1]!.end + 0.4)
  )
  if (!current) return null
  const pop = interpolate(t - current[0]!.start, [0, 0.12], [0.92, 1], {
    extrapolateRight: 'clamp',
  })
  return (
    <div
      style={{
        position: 'absolute',
        left: 60,
        right: 160,
        top: 1450,
        display: 'flex',
        justifyContent: 'center',
      }}
    >
      <div
        style={{
          ...font,
          transform: `scale(${pop})`,
          // White with a dark outline: readable on team colors, ink and white.
          color: '#FFFFFF',
          textShadow: OUTLINE,
          fontSize: 76,
          fontWeight: 700,
          lineHeight: 1.15,
          letterSpacing: -1,
          textAlign: 'center',
        }}
      >
        {current.map((w, i) => (
          <span key={i} style={{ color: t >= w.start ? '#FFFFFF' : '#B4B9C6' }}>
            {w.text}
            {i < current.length - 1 ? ' ' : ''}
          </span>
        ))}
      </div>
    </div>
  )
}
