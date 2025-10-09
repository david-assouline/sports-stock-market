// Enum and utility types (non-model types)
export type Sport = 'NFL' | 'NBA' | 'NHL'
export type TransactionType =
  | 'buy'
  | 'sell'
  | 'dividend'
  | 'championship_payout'
export type GameStatus = 'scheduled' | 'in_progress' | 'completed' | 'postponed'

export interface SportConfig {
  sport: Sport
  dividendPerWin: number
  championshipPayout: number
  positionLimitPercent: number
  maxSharesPerUser: number
}
