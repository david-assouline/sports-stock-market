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
  currentPrice: number
  totalShares: number
  outstandingShares: number
  logoUrl?: string
  isLocked: boolean
  lockedUntil?: Date
  createdAt: Date
  updatedAt: Date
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
