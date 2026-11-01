import { SPORT_PAGES, type SportPage } from '../teams/sports'

// Matchup pages exist for these sports only (baseball has team pages but no
// comparisons yet).
export const COMPARE_SPORTS = SPORT_PAGES.filter((s) => s.sport !== 'MLB')

export function getCompareSport(slug: string): SportPage | undefined {
  return COMPARE_SPORTS.find((s) => s.slug === slug.toLowerCase())
}
