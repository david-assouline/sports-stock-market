/**
 * Sports are shown as an emoji (compact UI) or a sport name, never as league
 * names (owner's rule).
 * League codes stay as data identifiers only.
 */
export const SPORT_EMOJI: Record<string, string> = {
  NFL: '🏈',
  NBA: '🏀',
  NHL: '🏒',
  MLB: '⚾',
}

export const SPORT_NAME: Record<string, string> = {
  NFL: 'Football',
  NBA: 'Basketball',
  NHL: 'Hockey',
  MLB: 'Baseball',
}

/** Sport name for a league code, for places with room for a word. */
export function sportName(league: string): string {
  return SPORT_NAME[league] ?? league
}

/** Emoji for a league code; falls back to a generic trophy. */
export function sportEmoji(league: string): string {
  return SPORT_EMOJI[league] ?? '🏆'
}
