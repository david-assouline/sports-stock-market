/** How a worn frame and flair look; unknown keys draw nothing. */

const FRAME_COLORS: Record<string, string> = {
  'frame-gold': '#FFD23F',
  'pass-frame-ice': '#8FD3FF',
  'pass-frame-diamond': '#B9F2FF',
}

const FLAIR_EMOJI: Record<string, string> = {
  'flair-crown': '👑',
  'pass-flair-snow': '❄️',
}

/** The ring color for a frame (the team frame wears the team's color). */
export function frameColor(
  frame: string | null,
  teamColor: string | null
): string | null {
  if (!frame) return null
  if (frame === 'frame-team') return teamColor
  return FRAME_COLORS[frame] ?? null
}

/** An emoji badge, or the favorite team's ticker for the ticker tag. */
export function flairBadge(
  flair: string | null,
  ticker: string | null
): { emoji: string } | { ticker: string } | null {
  if (!flair) return null
  if (flair === 'flair-ticker') return ticker ? { ticker } : null
  const emoji = FLAIR_EMOJI[flair]
  return emoji ? { emoji } : null
}

/** Confetti colors for the sale celebration under an equipped effect. */
export function effectConfetti(
  effect: string | null,
  teamColors: string[]
): { colors: string[]; double: boolean } {
  if (effect === 'effect-gold')
    return { colors: ['#FFD23F', '#F5B700', '#FFE680'], double: false }
  if (effect === 'pass-effect-snow')
    return { colors: ['#FFFFFF', '#CDEBFF', '#8FD3FF'], double: false }
  return { colors: teamColors, double: effect === 'effect-burst' }
}
