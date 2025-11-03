import mongoose, { Schema, InferSchemaType } from 'mongoose'
import type { Sport } from '@/lib/db/types'

// ============================================================================
// HOLDING MODEL - Current positions (what user owns right now)
// ============================================================================

const HoldingSchema = new Schema(
  {
    userId: {
      type: String, // Clerk ID
      required: true,
      index: true,
    },
    // Team/Player info
    teamId: {
      type: Schema.Types.ObjectId,
      ref: 'Team',
      required: true,
    },
    sport: {
      type: String,
      required: true,
      enum: ['NFL', 'NHL'] as Sport[],
    },
    // Position details
    quantity: {
      type: Number,
      required: true,
      min: 1,
    },
    averageCost: {
      type: Number,
      required: true,
      min: 0,
    },
    // Calculated fields
    totalCost: {
      type: Number,
      required: true,
      min: 0,
    },
  },
  {
    timestamps: {
      createdAt: 'firstPurchasedAt',
      updatedAt: 'lastUpdatedAt',
    },
    versionKey: false,
  }
)

// Indexes
HoldingSchema.index({ userId: 1 })
HoldingSchema.index({ teamId: 1 })
HoldingSchema.index({ userId: 1, teamId: 1 }, { unique: true })
HoldingSchema.index({ sport: 1 })

export type Holding = InferSchemaType<typeof HoldingSchema>

const HoldingModel =
  (mongoose.models.Holding as mongoose.Model<Holding>) ||
  mongoose.model<Holding>('Holding', HoldingSchema, 'holdings')

export default HoldingModel
