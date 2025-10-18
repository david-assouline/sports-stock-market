import mongoose, { Schema, InferSchemaType } from 'mongoose'

// ============================================================================
// TRANSACTION MODEL - Complete history (append-only)
// ============================================================================

export const TRANSACTION_TYPES = [
  'BUY',
  'SELL',
  'DEPOSIT',
  'WITHDRAWAL',
  'DIVIDEND',
  'BONUS',
] as const

export const TRANSACTION_STATUSES = [
  'PENDING',
  'COMPLETED',
  'FAILED',
  'CANCELLED',
] as const

export type TransactionType = (typeof TRANSACTION_TYPES)[number]
export type TransactionStatus = (typeof TRANSACTION_STATUSES)[number]

const TransactionSchema = new Schema(
  {
    userId: {
      type: String, // Clerk ID
      required: true,
      index: true,
    },
    // Transaction details
    type: {
      type: String,
      required: true,
      enum: TRANSACTION_TYPES,
    },
    // For stock transactions (BUY/SELL)
    teamId: {
      type: Schema.Types.ObjectId,
      ref: 'Team',
    },
    quantity: {
      type: Number,
      min: 1,
    },
    pricePerShare: {
      type: Number,
      min: 0,
    },
    // Financial impact
    amount: {
      type: Number, // Positive = credit, Negative = debit
      required: true,
    },
    balanceAfter: {
      type: Number,
      required: true,
      min: 0,
    },
    // Fees
    fee: {
      type: Number,
      default: 0,
      min: 0,
    },
    // Metadata
    description: {
      type: String,
    },
    status: {
      type: String,
      enum: TRANSACTION_STATUSES,
      default: 'COMPLETED',
    },
  },
  {
    timestamps: {
      createdAt: true,
      updatedAt: false, // Transactions are append-only, no updates
    },
    versionKey: false,
  }
)

// Indexes for efficient queries
TransactionSchema.index({ userId: 1, createdAt: -1 })
TransactionSchema.index({ type: 1, createdAt: -1 })
TransactionSchema.index({ status: 1 })
TransactionSchema.index({ teamId: 1, createdAt: -1 }, { sparse: true })

export type Transaction = InferSchemaType<typeof TransactionSchema>

const TransactionModel =
  (mongoose.models.Transaction as mongoose.Model<Transaction>) ||
  mongoose.model<Transaction>('Transaction', TransactionSchema, 'transactions')

export default TransactionModel
