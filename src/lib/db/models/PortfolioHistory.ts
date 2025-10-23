import mongoose, { Schema, InferSchemaType } from 'mongoose'

// ============================================================================
// PORTFOLIO HISTORY MODEL - Time-series snapshots
// ============================================================================

const PortfolioSnapshotSchema = new Schema(
  {
    userId: {
      type: String, // Clerk ID
      required: true,
      index: true,
    },
    // Portfolio value at this point in time
    totalValue: {
      type: Number,
      required: true,
      min: 0,
    },
    cashBalance: {
      type: Number,
      required: true,
      min: 0,
    },
    holdingsValue: {
      type: Number,
      required: true,
      min: 0,
    },
    // Performance metrics (unrealized gains on current holdings)
    unrealizedGainLoss: {
      type: Number,
      required: true,
    },
    unrealizedGainLossPercent: {
      type: Number,
      required: true,
    },
    // Optional: Breakdown by team
    breakdown: [
      {
        teamId: {
          type: Schema.Types.ObjectId,
          ref: 'Team',
          required: true,
        },
        teamName: {
          type: String,
          required: true,
        },
        value: {
          type: Number,
          required: true,
        },
        gainLoss: {
          type: Number,
          required: true,
        },
      },
    ],
    // Timestamp for this snapshot
    snapshotAt: {
      type: Date,
      required: true,
      default: Date.now,
      index: true,
    },
  },
  {
    timestamps: false, // Using snapshotAt instead
    versionKey: false,
  }
)

// Indexes for time-series queries
PortfolioSnapshotSchema.index({ userId: 1, snapshotAt: -1 })
PortfolioSnapshotSchema.index({ snapshotAt: -1 })

export type PortfolioSnapshot = InferSchemaType<typeof PortfolioSnapshotSchema>

const PortfolioHistoryModel =
  (mongoose.models.PortfolioHistory as mongoose.Model<PortfolioSnapshot>) ||
  mongoose.model<PortfolioSnapshot>(
    'PortfolioHistory',
    PortfolioSnapshotSchema,
    'portfolio_history'
  )

export default PortfolioHistoryModel
