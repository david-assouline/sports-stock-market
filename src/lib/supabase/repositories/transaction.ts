import { createClient } from '@/lib/supabase/server'
import type {
  Transaction,
  TransactionInsert,
  TransactionType,
  TransactionStatus,
} from '@/lib/supabase/types'

export async function getTransactionById(
  transactionId: string
): Promise<Transaction | null> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('transactions')
    .select('*')
    .eq('id', transactionId)
    .single()

  if (error) {
    if (error.code === 'PGRST116') return null
    console.error('[TRANSACTION] Error fetching transaction:', error)
    return null
  }

  return data as Transaction
}

export async function getUserTransactions(
  userId: string,
  limit: number = 50
): Promise<Transaction[]> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('transactions')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(limit)

  if (error) {
    console.error('[TRANSACTION] Error fetching user transactions:', error)
    return []
  }

  return data as Transaction[]
}

export async function createTransaction(
  transaction: TransactionInsert
): Promise<Transaction | null> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('transactions')
    .insert(transaction)
    .select()
    .single()

  if (error) {
    console.error('[TRANSACTION] Error creating transaction:', error)
    return null
  }

  return data as Transaction
}

export async function getTransactionsByType(
  userId: string,
  type: TransactionType,
  limit: number = 50
): Promise<Transaction[]> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('transactions')
    .select('*')
    .eq('user_id', userId)
    .eq('type', type)
    .order('created_at', { ascending: false })
    .limit(limit)

  if (error) {
    console.error('[TRANSACTION] Error fetching transactions by type:', error)
    return []
  }

  return data as Transaction[]
}

export async function getTransactionsByStatus(
  userId: string,
  status: TransactionStatus,
  limit: number = 50
): Promise<Transaction[]> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('transactions')
    .select('*')
    .eq('user_id', userId)
    .eq('status', status)
    .order('created_at', { ascending: false })
    .limit(limit)

  if (error) {
    console.error('[TRANSACTION] Error fetching transactions by status:', error)
    return []
  }

  return data as Transaction[]
}

export async function getTeamTransactions(
  teamId: string,
  limit: number = 50
): Promise<Transaction[]> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('transactions')
    .select('*')
    .eq('team_id', teamId)
    .order('created_at', { ascending: false })
    .limit(limit)

  if (error) {
    console.error('[TRANSACTION] Error fetching team transactions:', error)
    return []
  }

  return data as Transaction[]
}
