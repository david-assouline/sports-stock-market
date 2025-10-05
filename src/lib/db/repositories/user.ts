import type { ObjectId } from 'mongodb'
import { getDb } from '@/lib/db/client'
import type { User } from '@/lib/db/types'

export async function getUserByClerkId(clerkId: string): Promise<User | null> {
  const db = await getDb()
  return db.collection<User>('users').findOne({ clerkId })
}

export async function createUser(
  userData: Omit<User, '_id'>
): Promise<ObjectId> {
  const db = await getDb()
  const result = await db.collection<User>('users').insertOne({
    ...userData,
    createdAt: new Date(),
    updatedAt: new Date(),
  })
  return result.insertedId
}
