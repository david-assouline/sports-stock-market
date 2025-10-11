import mongoose, { Schema, InferSchemaType } from 'mongoose'

const TeamPricing = new Schema(
  {
    full_name: {
      type: String,
      required: true,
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
    sport: {
      type: String,
      required: true,
    },
    last_updated: {
      type: Date,
      required: true,
      default: Date.now,
    },
    current_price: {
      type: Number,
      required: true,
    },
    championship_win_probability: {
      type: Number,
      required: true,
    },
    expected_wins: {
      type: Number,
      required: true,
    },
  },
  {
    timestamps: false,
  }
)

export type TeamPricing = InferSchemaType<typeof TeamPricing>

const TeamPricingModel =
  (mongoose.models.TeamStock as mongoose.Model<TeamPricing>) ||
  mongoose.model<TeamPricing>('TeamPricing', TeamPricing, 'team_pricing')

export default TeamPricingModel
