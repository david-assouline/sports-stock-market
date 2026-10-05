import { FPS } from './brand'
import type { Word } from './Captions'

export interface TimedLine {
  scene: string
  text: string
  file: string
  duration: number
  words: Word[]
}
export interface Timing {
  voice: 'elevenlabs' | 'placeholder'
  lines: TimedLine[]
}

const LEAD = 0.25 // silence before the first word
const GAP = 0.2 // between lines
const END_HOLD = 1.6 // end card stays up after the last word

export interface Slot extends TimedLine {
  from: number // frames
  frames: number
  /** Word times shifted to the whole ad's clock. */
  words: Word[]
}

export function layout(t: Timing) {
  let s = LEAD
  const slots: Slot[] = t.lines.map((l, i) => {
    const start = s
    const last = i === t.lines.length - 1
    const len = l.duration + (last ? END_HOLD : GAP)
    s += len
    return {
      ...l,
      from: Math.round(start * FPS),
      frames: Math.round(len * FPS),
      words: l.words.map((w) => ({
        ...w,
        start: w.start + start,
        end: w.end + start,
      })),
    }
  })
  return { slots, total: Math.round(s * FPS) }
}
