import mongoose, { Schema, InferSchemaType } from 'mongoose'

// ============================================================================
// DIVIDEND MODEL - Dividend payment history (append-only)
// ============================================================================

export const DIVIDEND_STATUSES = ['COMPLETED', 'FAILED'] as const

export type DividendStatus = (typeof DIVIDEND_STATUSES)[number]

const DividendSchema = new Schema(
  {
    userId: {
      type: String, // Clerk ID
      required: true,
      index: true,
    },
    // Game reference
    gameId: {
      type: Schema.Types.ObjectId,
      ref: 'Game',
      required: true,
      index: true,
    },
    // Winning team
    teamId: {
      type: Schema.Types.ObjectId,
      ref: 'Team',
      required: true,
      index: true,
    },
    teamName: {
      type: String,
      required: true,
    },
    // Dividend calculation
    sharesHeld: {
      type: Number,
      required: true,
      min: 1,
    },
    dividendPerShare: {
      type: Number,
      required: true,
      min: 0,
    },
    totalAmount: {
      type: Number,
      required: true,
      min: 0,
    },
    // Game details (embedded for easy display)
    gameDetails: {
      homeTeam: {
        type: String,
        required: true,
      },
      awayTeam: {
        type: String,
        required: true,
      },
      homeScore: {
        type: Number,
        required: true,
      },
      awayScore: {
        type: Number,
        required: true,
      },
      gameDate: {
        type: Date,
        required: true,
      },
      week: {
        type: Number,
      },
      seasonYear: {
        type: Number,
      },
    },
    // Processing metadata
    processedAt: {
      type: Date,
      required: true,
      default: Date.now,
    },
    status: {
      type: String,
      enum: DIVIDEND_STATUSES,
      default: 'COMPLETED',
      required: true,
    },
  },
  {
    timestamps: {
      createdAt: true,
      updatedAt: false, // Dividends are append-only, no updates
    },
    versionKey: false,
  }
)

// Compound indexes for efficient queries
DividendSchema.index({ userId: 1, processedAt: -1 }) // User dividend history
DividendSchema.index({ gameId: 1 }) // Dividends for a specific game
DividendSchema.index({ teamId: 1, processedAt: -1 }) // Team dividend history
DividendSchema.index({ userId: 1, teamId: 1, processedAt: -1 }) // User's team dividends
DividendSchema.index({ status: 1 }) // Filter by status

export type Dividend = InferSchemaType<typeof DividendSchema>

const DividendModel =
  (mongoose.models.Dividend as mongoose.Model<Dividend>) ||
  mongoose.model<Dividend>('Dividend', DividendSchema, 'dividends')

export default DividendModel
