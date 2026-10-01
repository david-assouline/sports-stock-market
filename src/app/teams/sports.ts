import type { Sport } from '@/lib/supabase/types'

// Public copy names sports, not leagues. Route slugs and data identifiers keep
// the league codes.
export interface SportPage {
  sport: Sport
  slug: string
  label: string // "Hockey"
  noun: string // "hockey", used mid-sentence
  schemaSport: string // schema.org SportsTeam.sport
}

export const SPORT_PAGES: SportPage[] = [
  {
    sport: 'NFL',
    slug: 'nfl',
    label: 'Football',
    noun: 'football',
    schemaSport: 'American Football',
  },
  {
    sport: 'NHL',
    slug: 'nhl',
    label: 'Hockey',
    noun: 'hockey',
    schemaSport: 'Ice Hockey',
  },
  {
    sport: 'NBA',
    slug: 'nba',
    label: 'Basketball',
    noun: 'basketball',
    schemaSport: 'Basketball',
  },
  {
    sport: 'MLB',
    slug: 'mlb',
    label: 'Baseball',
    noun: 'baseball',
    schemaSport: 'Baseball',
  },
]

/** Visible sport label: the sport name, never the league name. */
export function sportTag(page: SportPage): string {
  return page.label
}

export function getSportPage(slug: string): SportPage | undefined {
  return SPORT_PAGES.find((s) => s.slug === slug.toLowerCase())
}

// A championship pays this many SC per share.
export const PAYOUT = 100

export function returnIfChampion(price: number): number {
  return price > 0 ? (PAYOUT / price - 1) * 100 : 0
}

export function formatOdds(probability: number): string {
  return `${(probability * 100).toFixed(1)}%`
}
