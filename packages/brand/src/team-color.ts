// Team tint rule: team surfaces carry white text, so the team color must reach
// WCAG AA (4.5:1) against white. If it doesn't, darken it until it does.

function hexToRgb(hex: string): [number, number, number] | null {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim())
  if (!m || !m[1]) return null
  const n = parseInt(m[1], 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

function toHex([r, g, b]: [number, number, number]): string {
  return `#${[r, g, b].map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')}`.toUpperCase()
}

function luminance([r, g, b]: [number, number, number]): number {
  const lin = (c: number) => {
    const s = c / 255
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
  }
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b)
}

export function contrastRatio(foreground: string, background: string): number {
  const a = hexToRgb(foreground)
  const b = hexToRgb(background)
  if (!a || !b) return 1
  const x = luminance(a)
  const y = luminance(b)
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05)
}

/** Chart strokes need 3:1 on their canvas, independently of team surfaces. */
export function accessibleChartColor(
  color: string,
  background: string
): string {
  let rgb: [number, number, number] = hexToRgb(color) ?? [59, 64, 76]
  const bg = hexToRgb(background)
  if (!bg) return FALLBACK
  const target = luminance(bg) < 0.18 ? 255 : 0
  for (let i = 0; i < 40; i++) {
    const candidate = toHex(rgb)
    if (contrastRatio(candidate, background) >= 3) return candidate
    rgb = rgb.map((channel) => channel + (target - channel) * 0.1) as [
      number,
      number,
      number,
    ]
  }
  return target === 255 ? '#FFFFFF' : '#000000'
}

export function contrastWithWhite(hex: string): number {
  const rgb = hexToRgb(hex)
  if (!rgb) return 1
  return 1.05 / (luminance(rgb) + 0.05)
}

const FALLBACK = '#3B404C'

/** A version of the team color that passes 4.5:1 under white text. */
export function accessibleTeamColor(
  hex: string | null | undefined,
  min = 4.5
): string {
  if (!hex) return FALLBACK
  let rgb = hexToRgb(hex)
  if (!rgb) return FALLBACK
  for (let i = 0; i < 20 && 1.05 / (luminance(rgb) + 0.05) < min; i++) {
    rgb = [rgb[0] * 0.9, rgb[1] * 0.9, rgb[2] * 0.9]
  }
  return toHex(rgb)
}

/**
 * Brand book team tint rule for team-colored surfaces under white type: the
 * primary; if white on it is under 4.5:1, the secondary; if that fails too,
 * the primary darkened until it passes.
 */
export function teamTint(
  primary: string | null | undefined,
  secondary?: string | null
): string {
  if (primary && contrastWithWhite(primary) >= 4.5) return primary
  if (secondary && contrastWithWhite(secondary) >= 4.5) return secondary
  return accessibleTeamColor(primary)
}
