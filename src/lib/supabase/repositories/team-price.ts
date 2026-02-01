import { createClient } from '@/lib/supabase/server'
import type {
  TeamPrice,
  TeamPriceInsert,
  TeamPriceUpdate,
  TeamPriceHistory,
  TeamPriceHistoryInsert,
} from '@/lib/supabase/types'

export async function getTeamPrice(teamId: string): Promise<TeamPrice | null> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('team_prices')
    .select('*')
    .eq('team_id', teamId)
    .single()

  if (error) {
    if (error.code === 'PGRST116') return null
    console.error('[TEAM_PRICE] Error fetching team price:', error)
    return null
  }

  return data as TeamPrice
}

export async function getAllTeamPrices(): Promise<TeamPrice[]> {
  const supabase = await createClient()
  const { data, error } = await supabase.from('team_prices').select('*')

  if (error) {
    console.error('[TEAM_PRICE] Error fetching all team prices:', error)
    return []
  }

  return data as TeamPrice[]
}

export async function getTeamPricesByIds(
  teamIds: string[]
): Promise<TeamPrice[]> {
  if (teamIds.length === 0) return []

  const supabase = await createClient()
  const { data, error } = await supabase
    .from('team_prices')
    .select('*')
    .in('team_id', teamIds)

  if (error) {
    console.error('[TEAM_PRICE] Error fetching team prices by IDs:', error)
    return []
  }

  return data as TeamPrice[]
}

export async function upsertTeamPrice(
  teamId: string,
  priceData: TeamPriceInsert
): Promise<TeamPrice | null> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('team_prices')
    .upsert(
      {
        ...priceData,
        team_id: teamId,
        last_updated: new Date().toISOString(),
      },
      { onConflict: 'team_id' }
    )
    .select()
    .single()

  if (error) {
    console.error('[TEAM_PRICE] Error upserting team price:', error)
    return null
  }

  return data as TeamPrice
}

export async function updateTeamPrice(
  teamId: string,
  updates: TeamPriceUpdate
): Promise<boolean> {
  const supabase = await createClient()
  const { error } = await supabase
    .from('team_prices')
    .update({
      ...updates,
      last_updated: new Date().toISOString(),
    })
    .eq('team_id', teamId)

  if (error) {
    console.error('[TEAM_PRICE] Error updating team price:', error)
    return false
  }

  return true
}

// Team Price History

export async function createTeamPriceHistory(
  history: TeamPriceHistoryInsert
): Promise<string | null> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('team_price_history')
    .insert(history)
    .select('id')
    .single()

  if (error) {
    console.error('[TEAM_PRICE] Error creating price history:', error)
    return null
  }

  return data.id
}

export async function getTeamPriceHistory(
  teamId: string,
  days: number = 30
): Promise<TeamPriceHistory[]> {
  const supabase = await createClient()
  const cutoffDate = new Date()
  cutoffDate.setDate(cutoffDate.getDate() - days)

  const { data, error } = await supabase
    .from('team_price_history')
    .select('*')
    .eq('team_id', teamId)
    .gte('timestamp', cutoffDate.toISOString())
    .order('timestamp', { ascending: true })

  if (error) {
    console.error('[TEAM_PRICE] Error fetching price history:', error)
    return []
  }

  return data as TeamPriceHistory[]
}

export async function getPreviousTeamPrice(
  teamId: string,
  beforeDate: Date
): Promise<TeamPriceHistory | null> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('team_price_history')
    .select('*')
    .eq('team_id', teamId)
    .lte('timestamp', beforeDate.toISOString())
    .order('timestamp', { ascending: false })
    .limit(1)
    .single()

  if (error) {
    if (error.code === 'PGRST116') return null
    console.error('[TEAM_PRICE] Error fetching previous price:', error)
    return null
  }

  return data as TeamPriceHistory
}
