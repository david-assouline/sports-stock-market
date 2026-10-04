// Team crest ("varsity hex"): the hexagon from the Sporty Stocks logo in the
// team's main color, a chevron in its second color sitting flush on the
// bottom point, and an outlined italic monogram. Original artwork built from
// team colors only, never a team's logo. Geometry is in a 100 x 100 box and
// shared by the app (react-native-svg) and the website (inline SVG).

import { contrastRatio, contrastWithWhite } from './team-color'

export const CREST_VIEWBOX = '0 0 100 100'

/** Pointy-top hexagon; draw it with a 4-unit round-join stroke in the same color. */
export const CREST_HEX_PATH = 'M50 3 L91 26.5 V73.5 L50 97 L9 73.5 V26.5 Z'

/** Everything above a V parallel to the hexagon's bottom edges. */
export const CREST_TOP_CLIP_PATH = 'M-10 -10 H110 V52.6 L50 87 L-10 52.6 Z'

/** Horizontal shear for the monogram (Onest has no italic). */
export const CREST_SKEW_DEGREES = -10

export interface CrestColors {
  /** Hexagon fill. */
  body: string
  /** Chevron fill. */
  accent: string
  /** Stroke around the monogram; null draws none. */
  outline: string | null
  /** Monogram fill. */
  text: string
}

function mix(hex: string, toward: string, amount: number): string {
  const parse = (h: string) => {
    const n = parseInt(h.replace('#', ''), 16)
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
  }
  const a = parse(hex)
  const b = parse(toward)
  return `#${a
    .map((v, i) => Math.round(v + ((b[i] ?? v) - v) * amount))
    .map((v) => v.toString(16).padStart(2, '0'))
    .join('')}`.toUpperCase()
}

// Plain RGB distance: catches same-brightness pairs that are clearly
// different colors (Thunder blue and orange), which a contrast ratio misses.
function rgbDistance(a: string, b: string): number {
  const parse = (h: string) => {
    const n = parseInt(h.replace('#', ''), 16)
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
  }
  const x = parse(a)
  const y = parse(b)
  return Math.hypot(...x.map((v, i) => v - (y[i] ?? v)))
}

function darkenForWhiteText(hex: string): string {
  let out = hex
  for (let i = 0; i < 30 && contrastWithWhite(out) < 3; i++) {
    out = mix(out, '#000000', 0.08)
  }
  return out
}

const VALID = /^#[0-9a-f]{6}$/i

/**
 * Crest colors from a team's official primary and secondary.
 * - A primary too light for white letters (gold, silver) swaps with a dark
 *   secondary, so the Saints are black with a gold chevron.
 * - A white or near-matching secondary becomes a light tint of the body, so
 *   the chevron stays visible on white screens.
 */
export function crestColors(
  primary: string,
  secondary?: string | null
): CrestColors {
  const p = VALID.test(primary) ? primary.toUpperCase() : '#3B404C'
  const s = secondary && VALID.test(secondary) ? secondary.toUpperCase() : null

  let body = p
  let accent = s
  if (contrastWithWhite(p) < 3 && s && contrastWithWhite(s) >= 3) {
    body = s
    accent = p
  }
  body = darkenForWhiteText(body)

  const usable =
    accent !== null &&
    contrastWithWhite(accent) >= 1.25 &&
    (contrastRatio(accent, body) >= 1.35 || rgbDistance(accent, body) >= 120)
  const chevron = usable && accent ? accent : mix(body, '#FFFFFF', 0.55)

  // The white monogram needs an edge that separates it from the body: the
  // chevron color when it's dark enough to read, otherwise a deep body shade.
  const outline =
    usable && contrastWithWhite(chevron) >= 1.6
      ? chevron
      : mix(body, '#000000', 0.45)

  return { body, accent: chevron, outline, text: '#FFFFFF' }
}

/**
 * Crest for surfaces already filled with the team color (team page header,
 * trending cards): a white hexagon with the monogram in the team color and
 * the chevron in the second color (or a pale team tint when that's white, so it
 * doesn't vanish into the team-colored surface).
 */
export function crestColorsOnTeamColor(
  primary: string,
  secondary?: string | null
): CrestColors {
  const { body } = crestColors(primary, secondary)
  const s = secondary && VALID.test(secondary) ? secondary.toUpperCase() : null
  const chevron =
    s && contrastWithWhite(s) >= 1.6 && rgbDistance(s, body) >= 60
      ? s
      : mix(body, '#FFFFFF', 0.7)
  return { body: '#FFFFFF', accent: chevron, outline: null, text: body }
}

/** Monogram font size in crest units: two letters run larger than three. */
export function crestFontSize(ticker: string): number {
  return ticker.length <= 2 ? 30 : 24.6
}
