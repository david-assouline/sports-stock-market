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
