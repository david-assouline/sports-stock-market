import mongoose, { Schema, InferSchemaType } from 'mongoose'

// ============================================================================
// USER MODEL - Core profile and current balance
// ============================================================================

const UserSchema = new Schema(
  {
    clerkId: {
      type: String,
      required: true,
      unique: true,
    },
    email: {
      type: String,
      required: true,
      unique: true,
    },
    username: {
      type: String,
      minlength: 3,
      maxlength: 30,
    },
    balance: {
      type: Number,
      required: true,
      default: 10000, // Starting balance
      min: 0,
    },
    deposits: {
      type: Number,
      required: true,
      default: 10000, // Total amount deposited (starts with initial balance)
      min: 0,
    },
    settings: {
      emailNotifications: {
        type: Boolean,
        default: true,
      },
      theme: {
        type: String,
        enum: ['light', 'dark', 'system'],
        default: 'system',
      },
    },
    lastLoginAt: {
      type: Date,
      required: false,
    },
    lastTradeAt: {
      type: Date,
      required: false,
    },
    // Leaderboard ranking (calculated daily by cron)
    rank: {
      type: Number,
      required: false,
      index: true,
    },
    // Social features
    followers: {
      type: [String], // Array of clerkIds who follow this user
      default: [],
    },
    following: {
      type: [String], // Array of clerkIds this user follows
      default: [],
    },
    // Referral system
    referredBy: {
      type: String, // ClerkId of the user who referred this user
      required: false,
    },
    referralCount: {
      type: Number,
      default: 0,
      min: 0,
    },
    referralEarnings: {
      type: Number,
      default: 0,
      min: 0,
    },
    hasCompletedFirstTrade: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true, // Adds createdAt and updatedAt
    versionKey: false,
  }
)

export type User = InferSchemaType<typeof UserSchema>

const UserModel =
  (mongoose.models.User as mongoose.Model<User>) ||
  mongoose.model<User>('User', UserSchema, 'users')

export default UserModel
