import { createClient } from '@/lib/supabase/server'
import type {
  Holding,
  HoldingInsert,
  HoldingUpdate,
  Sport,
} from '@/lib/supabase/types'

export async function getHoldingById(
  holdingId: string
): Promise<Holding | null> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('holdings')
    .select('*')
    .eq('id', holdingId)
    .single()

  if (error) {
    if (error.code === 'PGRST116') return null
    console.error('[HOLDING] Error fetching holding:', error)
    return null
  }

  return data as Holding
}

export async function getUserHoldings(userId: string): Promise<Holding[]> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('holdings')
    .select('*')
    .eq('user_id', userId)

  if (error) {
    console.error('[HOLDING] Error fetching user holdings:', error)
    return []
  }

  return data as Holding[]
}

export async function getUserHolding(
  userId: string,
  teamId: string
): Promise<Holding | null> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('holdings')
    .select('*')
    .eq('user_id', userId)
    .eq('team_id', teamId)
    .single()

  if (error) {
    if (error.code === 'PGRST116') return null
    console.error('[HOLDING] Error fetching user holding:', error)
    return null
  }

  return data as Holding
}

export async function createHolding(
  holding: HoldingInsert
): Promise<string | null> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('holdings')
    .insert(holding)
    .select('id')
    .single()

  if (error) {
    console.error('[HOLDING] Error creating holding:', error)
    return null
  }

  return data.id
}

export async function updateHolding(
  userId: string,
  teamId: string,
  updates: HoldingUpdate
): Promise<Holding | null> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('holdings')
    .update({
      ...updates,
      last_updated_at: new Date().toISOString(),
    })
    .eq('user_id', userId)
    .eq('team_id', teamId)
    .select()
    .single()

  if (error) {
    console.error('[HOLDING] Error updating holding:', error)
    return null
  }

  return data as Holding
}

export async function deleteHolding(
  userId: string,
  teamId: string
): Promise<boolean> {
  const supabase = await createClient()
  const { error } = await supabase
    .from('holdings')
    .delete()
    .eq('user_id', userId)
    .eq('team_id', teamId)

  if (error) {
    console.error('[HOLDING] Error deleting holding:', error)
    return false
  }

  return true
}

export async function getHoldingsBySport(
  userId: string,
  sport: Sport
): Promise<Holding[]> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('holdings')
    .select('*')
    .eq('user_id', userId)
    .eq('sport', sport)

  if (error) {
    console.error('[HOLDING] Error fetching holdings by sport:', error)
    return []
  }

  return data as Holding[]
}

export async function getHoldingsByTeamIds(
  teamIds: string[]
): Promise<Holding[]> {
  if (teamIds.length === 0) return []

  const supabase = await createClient()
  const { data, error } = await supabase
    .from('holdings')
    .select('*')
    .in('team_id', teamIds)

  if (error) {
    console.error('[HOLDING] Error fetching holdings by team IDs:', error)
    return []
  }

  return data as Holding[]
}
