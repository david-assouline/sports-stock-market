import { isSportActive } from '@/lib/config/sports'
import { SPORT_PAGES, type SportPage } from '../teams/sports'

// /odds/hockey and friends use the sport name in the URL, never the league
// code. Only sports in season get a page.
export const ODDS_SPORTS = SPORT_PAGES.filter((p) => isSportActive(p.sport))

export function getOddsSport(slug: string): SportPage | undefined {
  return ODDS_SPORTS.find((p) => p.noun === slug.toLowerCase())
}
