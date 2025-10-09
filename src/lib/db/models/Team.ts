import mongoose, { Schema, InferSchemaType } from 'mongoose'

const TeamSchema = new Schema(
  {
    name: {
      type: String,
      required: true,
    },
    sport: {
      type: String,
      enum: ['NFL', 'NBA', 'NHL'] as const,
      required: true,
    },
    league: {
      type: String,
      required: true,
    },
    logoUrl: {
      type: String,
    },
    isLocked: {
      type: Boolean,
      required: true,
      default: false,
    },
    lockedUntil: {
      type: Date,
    },
  },
  {
    timestamps: true,
  }
)

export type Team = InferSchemaType<typeof TeamSchema>

const TeamModel =
  (mongoose.models.Team as mongoose.Model<Team>) ||
  mongoose.model<Team>('Team', TeamSchema)

export default TeamModel
