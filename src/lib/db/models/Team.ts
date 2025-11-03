import mongoose, { Schema, InferSchemaType } from 'mongoose'
import type { Sport } from '@/lib/db/types'

const SUPPORTED_SPORTS: Sport[] = ['NFL', 'NHL']

const TeamSchema = new Schema(
  {
    full_name: {
      type: String,
      required: true,
      unique: true,
    },
    city: {
      type: String,
      required: true,
    },
    team_name: {
      type: String,
      required: true,
    },
    team_abbreviation: {
      type: String,
      required: true,
    },
    espn_id: {
      type: Number,
      required: true,
    },
    sport: {
      type: String,
      required: true,
      enum: SUPPORTED_SPORTS,
    },
    color: {
      type: String,
      required: true,
    },
    // Trading lock status
    isLocked: {
      type: Boolean,
      required: true,
      default: false,
      index: true,
    },
    lockReason: {
      type: String,
      required: false,
    },
    nextGameId: {
      type: Schema.Types.ObjectId,
      ref: 'Game',
      required: false,
    },
    lockedUntil: {
      type: Date,
      required: false,
    },
  },
  {
    timestamps: false,
    versionKey: false,
  }
)

// Compound index for efficient lookups
TeamSchema.index({ full_name: 1, sport: 1 }, { unique: true })

export type Team = InferSchemaType<typeof TeamSchema>

const TeamModel =
  (mongoose.models.Team as mongoose.Model<Team>) ||
  mongoose.model<Team>('Team', TeamSchema, 'teams')

export default TeamModel
