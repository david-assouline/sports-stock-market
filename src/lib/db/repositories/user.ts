import type { Types } from 'mongoose'
import connectDB from '@/lib/db/mongoose'
import UserModel, { type User } from '@/lib/db/models/User'

export async function getUserByClerkId(clerkId: string): Promise<User | null> {
  await connectDB()
  return UserModel.findOne({ clerkId }).lean()
}

export async function createUser(
  userData: Omit<User, '_id' | 'createdAt' | 'updatedAt'>
): Promise<Types.ObjectId> {
  await connectDB()
  const user = await UserModel.create(userData)
  return user._id as Types.ObjectId
}

/**
 * Create a new user with a starting balance
 * Called from Clerk webhook when user signs up
 */
export async function createUserWithBalance(userData: {
  clerkId: string
  email: string
  username?: string
  balance?: number
}): Promise<Types.ObjectId> {
  await connectDB()

  const user = await UserModel.create({
    clerkId: userData.clerkId,
    email: userData.email,
    username: userData.username,
    balance: userData.balance || 10000, // Default $10,000 if not specified
  })

  return user._id as Types.ObjectId
}

/**
 * Get user with balance information
 * Returns user data including current balance
 */
export async function getUserWithBalance(
  clerkId: string
): Promise<User | null> {
  await connectDB()
  return UserModel.findOne({ clerkId }).select('+balance').lean()
}

/**
 * Update user balance
 */
export async function updateUserBalance(
  clerkId: string,
  newBalance: number
): Promise<boolean> {
  await connectDB()

  const result = await UserModel.updateOne(
    { clerkId },
    { $set: { balance: newBalance } }
  )

  return result.modifiedCount > 0
}

/**
 * Update user's last login timestamp
 * Called when user accesses the app
 */
export async function updateLastLoginAt(clerkId: string): Promise<boolean> {
  await connectDB()

  const result = await UserModel.updateOne(
    { clerkId },
    { $set: { lastLoginAt: new Date() } }
  )

  return result.modifiedCount > 0
}

/**
 * Update user's last trade timestamp
 * Called when user executes a buy or sell order
 */
export async function updateLastTradeAt(clerkId: string): Promise<boolean> {
  await connectDB()

  const result = await UserModel.updateOne(
    { clerkId },
    { $set: { lastTradeAt: new Date() } }
  )

  return result.modifiedCount > 0
}
