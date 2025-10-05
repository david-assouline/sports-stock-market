import type { SportConfig } from '@/lib/db/types'

export const SPORT_CONFIGS: Record<string, SportConfig> = {
  NFL: {
    sport: 'NFL',
    dividendPerWin: 5,
    championshipPayout: 100,
    positionLimitPercent: 0.1,
    maxSharesPerUser: 1000,
  },
}

export function getSportConfig(sport: string): SportConfig {
  const config = SPORT_CONFIGS[sport]
  if (!config) {
    throw new Error(`Sport configuration not found for: ${sport}`)
  }
  return config
}
