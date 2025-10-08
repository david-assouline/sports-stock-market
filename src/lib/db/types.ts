import type { ObjectId } from 'mongodb'

export type Sport = 'NFL' | 'NBA' | 'NHL'
export type TransactionType =
  | 'buy'
  | 'sell'
  | 'dividend'
  | 'championship_payout'
export type GameStatus = 'scheduled' | 'in_progress' | 'completed' | 'postponed'

export interface User {
  _id?: ObjectId
  clerkId: string
  email: string
  balance: number
  createdAt: Date
  updatedAt: Date
}

export interface Portfolio {
  _id?: ObjectId
  userId: ObjectId
  teamId: ObjectId
  shares: number
  avgPurchasePrice: number
  createdAt: Date
  updatedAt: Date
}

export interface Team {
  _id?: ObjectId
  name: string
  sport: Sport
  league: string
  logoUrl?: string
  isLocked: boolean
  lockedUntil?: Date
  createdAt: Date
  updatedAt: Date
}

export interface TeamStock {
  _id?: ObjectId
  team_id: string
  team_name: string
  win_probability: number
  expected_wins: number
  last_updated: Date
}

export interface TeamStockHistory {
  _id?: ObjectId
  team_id: string
  team_name: string
  win_probability: number
  expected_wins: number
  timestamp: Date
  metadata?: Record<string, unknown>
}

export interface Game {
  _id?: ObjectId
  externalId?: string // ID from sports API
  homeTeamId: ObjectId
  awayTeamId: ObjectId
  sport: Sport
  status: GameStatus
  startTime: Date
  endTime?: Date
  homeScore?: number
  awayScore?: number
  winnerId?: ObjectId
  createdAt: Date
  updatedAt: Date
}

export interface Transaction {
  _id?: ObjectId
  userId: ObjectId
  teamId: ObjectId
  type: TransactionType
  shares: number
  pricePerShare: number
  totalAmount: number
  gameId?: ObjectId // For dividend transactions
  timestamp: Date
}

export interface Dividend {
  _id?: ObjectId
  gameId: ObjectId
  teamId: ObjectId
  amountPerShare: number
  totalPaid: number
  recipientCount: number
  paidAt: Date
}

export interface SportConfig {
  sport: Sport
  dividendPerWin: number
  championshipPayout: number
  positionLimitPercent: number
  maxSharesPerUser: number
}

export interface LeagueSettings {
  _id?: ObjectId
  league_id: string
  league_name: string
  dividend_per_win: number
  superbowl_payout: number
  house_edge: number
  max_position_size: number
  trading_enabled: boolean
  createdAt?: Date
  updatedAt?: Date
}
