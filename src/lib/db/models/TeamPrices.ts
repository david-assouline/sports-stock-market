import mongoose, { Schema, InferSchemaType } from 'mongoose'

const TeamPricesSchema = new Schema(
  {
    team_id: {
      type: Schema.Types.ObjectId,
      ref: 'Team',
      required: true,
      unique: true,
      index: true,
    },
    championship_win_probability: {
      type: Number,
      required: true,
    },
    current_price: {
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
    versionKey: false,
  }
)

export type TeamPrice = InferSchemaType<typeof TeamPricesSchema>

const TeamPricesModel =
  (mongoose.models.TeamPrices as mongoose.Model<TeamPrice>) ||
  mongoose.model<TeamPrice>('TeamPrices', TeamPricesSchema, 'team_prices')

export default TeamPricesModel
