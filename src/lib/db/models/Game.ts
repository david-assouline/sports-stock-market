import mongoose, { Schema, InferSchemaType } from 'mongoose'
import type { Sport } from '@/lib/db/types'

// ============================================================================
// GAME MODEL - Game results and dividend tracking
// ============================================================================

export const GAME_STATUSES = [
  'SCHEDULED',
  'IN_PROGRESS',
  'FINAL',
  'CANCELLED',
] as const

export type GameStatus = (typeof GAME_STATUSES)[number]

const GameSchema = new Schema(
  {
    sport: {
      type: String,
      required: true,
      enum: ['NFL', 'NBA', 'MLB', 'NHL', 'Soccer'] as Sport[],
      index: true,
    },
    gameDate: {
      type: Date,
      required: true,
      index: true,
    },
    // Season tracking (for ESPN API integration)
    seasonYear: {
      type: Number,
      index: true,
    },
    seasonType: {
      type: Number,
      index: true,
      // 1 = Preseason, 2 = Regular Season, 3 = Playoffs, 4 = Off Season
    },
    week: {
      type: Number,
      index: true,
    },
    // Home team
    homeTeamId: {
      type: Schema.Types.ObjectId,
      ref: 'Team',
      required: true,
      index: true,
    },
    homeTeamName: {
      type: String,
      required: true,
    },
    homeScore: {
      type: Number,
    },
    // Away team
    awayTeamId: {
      type: Schema.Types.ObjectId,
      ref: 'Team',
      required: true,
      index: true,
    },
    awayTeamName: {
      type: String,
      required: true,
    },
    awayScore: {
      type: Number,
    },
    // Game result
    winnerTeamId: {
      type: Schema.Types.ObjectId,
      ref: 'Team',
    },
    status: {
      type: String,
      enum: GAME_STATUSES,
      default: 'SCHEDULED',
      index: true,
    },
    // Dividend configuration
    dividendAmount: {
      type: Number,
      default: 2.0, // Default: $2.00 per share for regular season wins
      min: 0,
    },
    dividendProcessed: {
      type: Boolean,
      default: false,
      index: true,
    },
    dividendProcessedAt: {
      type: Date,
    },
    dividendRecipients: {
      type: Number,
      default: 0,
      min: 0,
    },
    dividendTotalPaid: {
      type: Number,
      default: 0,
      min: 0,
    },
    // External data integration
    externalGameId: {
      type: String,
      unique: true,
      sparse: true, // Allow null values
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
)

// Compound indexes for efficient queries
GameSchema.index({ status: 1, dividendProcessed: 1 }) // Find unprocessed finals
GameSchema.index({ homeTeamId: 1, gameDate: -1 }) // Home team schedule
GameSchema.index({ awayTeamId: 1, gameDate: -1 }) // Away team schedule
GameSchema.index({ winnerTeamId: 1, dividendProcessed: 1 }) // Winning teams
GameSchema.index({ gameDate: -1 }) // Recent games
GameSchema.index({ seasonYear: 1, seasonType: 1, week: 1 }) // Season queries
GameSchema.index({ seasonType: 1, status: 1, dividendProcessed: 1 }) // Regular season dividends

export type Game = InferSchemaType<typeof GameSchema>

const GameModel =
  (mongoose.models.Game as mongoose.Model<Game>) ||
  mongoose.model<Game>('Game', GameSchema, 'games')

export default GameModel
