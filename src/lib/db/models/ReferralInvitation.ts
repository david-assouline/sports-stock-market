import mongoose, { Schema, InferSchemaType } from 'mongoose'

// ============================================================================
// REFERRAL INVITATION MODEL - Tracks email-based referral invitations
// ============================================================================

const ReferralInvitationSchema = new Schema(
  {
    referrerClerkId: {
      type: String,
      required: true,
      index: true,
    },
    invitedEmail: {
      type: String,
      required: true,
      unique: true,
      index: true,
      lowercase: true,
      trim: true,
    },
    status: {
      type: String,
      enum: ['PENDING', 'COMPLETED', 'EXPIRED'],
      default: 'PENDING',
      required: true,
      index: true,
    },
    referredUserClerkId: {
      type: String,
      required: false, // Set when the invited user signs up
    },
    bonusAmount: {
      type: Number,
      default: 500,
      required: true,
    },
    invitedAt: {
      type: Date,
      default: Date.now,
      required: true,
    },
    completedAt: {
      type: Date,
      required: false, // Set when bonus is awarded
    },
  },
  {
    timestamps: true, // Adds createdAt and updatedAt
    versionKey: false,
  }
)

// Compound index for efficient queries
ReferralInvitationSchema.index({ referrerClerkId: 1, status: 1 })

export type ReferralInvitation = InferSchemaType<
  typeof ReferralInvitationSchema
> & {
  _id?: mongoose.Types.ObjectId | string
}

const ReferralInvitationModel =
  (mongoose.models.ReferralInvitation as mongoose.Model<ReferralInvitation>) ||
  mongoose.model<ReferralInvitation>(
    'ReferralInvitation',
    ReferralInvitationSchema,
    'referral_invitations'
  )

export default ReferralInvitationModel
