import mongoose, { Schema, InferSchemaType } from 'mongoose'

const TeamPriceHistorySchema = new Schema(
  {
    team_id: {
      type: Schema.Types.ObjectId,
      ref: 'Team',
      required: true,
      index: true,
    },
    championship_win_probability: {
      type: Number,
      required: true,
    },
    price: {
      type: Number,
      required: true,
    },
    expected_wins: {
      type: Number,
      required: true,
    },
    timestamp: {
      type: Date,
      required: true,
    },
  },
  {
    timeseries: {
      timeField: 'timestamp',
      metaField: 'team_id',
      granularity: 'hours',
    },
    timestamps: false,
    versionKey: false,
  }
)

export type TeamPriceHistory = InferSchemaType<typeof TeamPriceHistorySchema>

const TeamPriceHistoryModel =
  (mongoose.models.TeamPriceHistory as mongoose.Model<TeamPriceHistory>) ||
  mongoose.model<TeamPriceHistory>(
    'TeamPriceHistory',
    TeamPriceHistorySchema,
    'team_price_history'
  )

export default TeamPriceHistoryModel
