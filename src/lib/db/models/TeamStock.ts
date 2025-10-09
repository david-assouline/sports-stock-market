import mongoose, { Schema, InferSchemaType } from 'mongoose'

const TeamStockSchema = new Schema(
  {
    team_id: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    team_name: {
      type: String,
      required: true,
    },
    win_probability: {
      type: Number,
      required: true,
    },
    expected_wins: {
      type: Number,
      required: true,
    },
    last_updated: {
      type: Date,
      required: true,
      default: Date.now,
    },
  },
  {
    timestamps: false,
  }
)

export type TeamStock = InferSchemaType<typeof TeamStockSchema>

const TeamStockModel =
  (mongoose.models.TeamStock as mongoose.Model<TeamStock>) ||
  mongoose.model<TeamStock>('TeamStock', TeamStockSchema, 'team_stocks')

export default TeamStockModel
