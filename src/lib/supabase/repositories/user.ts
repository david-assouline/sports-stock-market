import { createClient } from '@/lib/supabase/server'
import type { User, UserInsert, UserUpdate } from '@/lib/supabase/types'

export async function getUserById(userId: string): Promise<User | null> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('users')
    .select('*')
    .eq('id', userId)
    .single()

  if (error) {
    if (error.code === 'PGRST116') return null // Not found
    console.error('[USER] Error fetching user:', error)
    return null
  }

  return data as User
}

export async function createUser(userData: UserInsert): Promise<string | null> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('users')
    .insert(userData)
    .select('id')
    .single()

  if (error) {
    console.error('[USER] Error creating user:', error)
    return null
  }

  return data.id
}

export async function createUserWithBalance(userData: {
  id: string
  email: string
  username?: string
  balance?: number
}): Promise<string | null> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('users')
    .insert({
      id: userData.id,
      email: userData.email,
      username: userData.username || null,
      balance: userData.balance || 10000,
      deposits: userData.balance || 10000,
    })
    .select('id')
    .single()

  if (error) {
    console.error('[USER] Error creating user:', error)
    return null
  }

  return data.id
}

export async function getUserWithBalance(userId: string): Promise<User | null> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('users')
    .select('*')
    .eq('id', userId)
    .single()

  if (error) {
    if (error.code === 'PGRST116') return null
    console.error('[USER] Error fetching user:', error)
    return null
  }

  return data as User
}

export async function updateUserBalance(
  userId: string,
  newBalance: number
): Promise<boolean> {
  const supabase = await createClient()
  const { error } = await supabase
    .from('users')
    .update({ balance: newBalance })
    .eq('id', userId)

  if (error) {
    console.error('[USER] Error updating balance:', error)
    return false
  }

  return true
}

export async function updateLastLoginAt(userId: string): Promise<boolean> {
  const supabase = await createClient()
  const { error } = await supabase
    .from('users')
    .update({ last_login_at: new Date().toISOString() })
    .eq('id', userId)

  if (error) {
    console.error('[USER] Error updating last login:', error)
    return false
  }

  return true
}

export async function updateLastTradeAt(userId: string): Promise<boolean> {
  const supabase = await createClient()
  const { error } = await supabase
    .from('users')
    .update({ last_trade_at: new Date().toISOString() })
    .eq('id', userId)

  if (error) {
    console.error('[USER] Error updating last trade:', error)
    return false
  }

  return true
}

export async function updateUser(
  userId: string,
  updates: UserUpdate
): Promise<boolean> {
  const supabase = await createClient()
  const { error } = await supabase
    .from('users')
    .update(updates)
    .eq('id', userId)

  if (error) {
    console.error('[USER] Error updating user:', error)
    return false
  }

  return true
}

export async function getUserByEmail(email: string): Promise<User | null> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('users')
    .select('*')
    .eq('email', email.toLowerCase().trim())
    .single()

  if (error) {
    if (error.code === 'PGRST116') return null
    console.error('[USER] Error fetching user by email:', error)
    return null
  }

  return data as User
}

export async function getUserByUsername(
  username: string
): Promise<User | null> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('users')
    .select('*')
    .eq('username', username)
    .single()

  if (error) {
    if (error.code === 'PGRST116') return null
    console.error('[USER] Error fetching user by username:', error)
    return null
  }

  return data as User
}

export async function getAllUsers(): Promise<User[]> {
  const supabase = await createClient()
  const { data, error } = await supabase.from('users').select('*')

  if (error) {
    console.error('[USER] Error fetching all users:', error)
    return []
  }

  return data as User[]
}

export async function getUserCount(): Promise<number> {
  const supabase = await createClient()
  const { count, error } = await supabase
    .from('users')
    .select('*', { count: 'exact', head: true })

  if (error) {
    console.error('[USER] Error counting users:', error)
    return 0
  }

  return count || 0
}

export async function getUsersPaginated(
  offset: number,
  limit: number
): Promise<User[]> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('users')
    .select('id')
    .range(offset, offset + limit - 1)

  if (error) {
    console.error('[USER] Error fetching users paginated:', error)
    return []
  }

  return data as User[]
}

export async function getUsersWithRank(limit: number): Promise<User[]> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('users')
    .select('*')
    .not('rank', 'is', null)
    .order('rank', { ascending: true })
    .limit(limit)

  if (error) {
    console.error('[USER] Error fetching users with rank:', error)
    return []
  }

  return data as User[]
}

export async function bulkUpdateRanks(
  updates: { userId: string; rank: number }[]
): Promise<number> {
  const supabase = await createClient()
  let modifiedCount = 0

  // Supabase doesn't have bulk update, so we need to do individual updates
  // Using Promise.all for parallel execution
  const results = await Promise.all(
    updates.map(async ({ userId, rank }) => {
      const { error } = await supabase
        .from('users')
        .update({ rank })
        .eq('id', userId)

      return error ? 0 : 1
    })
  )

  modifiedCount = results.reduce((sum: number, count: number) => sum + count, 0)

  return modifiedCount
}

export async function searchUsersByUsername(
  query: string,
  limit: number = 3
): Promise<User[]> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('users')
    .select('*')
    .ilike('username', `%${query}%`)
    .not('username', 'is', null)
    .order('rank', { ascending: true, nullsFirst: false })
    .limit(limit)

  if (error) {
    console.error('[USER] Error searching users:', error)
    return []
  }

  return data as User[]
}
