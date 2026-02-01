import { createClient } from '@/lib/supabase/server'
import type { Team, TeamInsert, TeamUpdate, Sport } from '@/lib/supabase/types'

export async function getTeamById(teamId: string): Promise<Team | null> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('teams')
    .select('*')
    .eq('id', teamId)
    .single()

  if (error) {
    if (error.code === 'PGRST116') return null
    console.error('[TEAM] Error fetching team:', error)
    return null
  }

  return data as Team
}

export async function getAllTeams(): Promise<Team[]> {
  const supabase = await createClient()
  const { data, error } = await supabase.from('teams').select('*')

  if (error) {
    console.error('[TEAM] Error fetching all teams:', error)
    return []
  }

  return data as Team[]
}

export async function getTeamsBySport(sport: Sport): Promise<Team[]> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('teams')
    .select('*')
    .eq('sport', sport)

  if (error) {
    console.error('[TEAM] Error fetching teams by sport:', error)
    return []
  }

  return data as Team[]
}

export async function getTeamByFullName(
  fullName: string,
  sport: Sport
): Promise<Team | null> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('teams')
    .select('*')
    .eq('full_name', fullName)
    .eq('sport', sport)
    .single()

  if (error) {
    if (error.code === 'PGRST116') return null
    console.error('[TEAM] Error fetching team by name:', error)
    return null
  }

  return data as Team
}

export async function getTeamByEspnId(
  espnId: number,
  sport: Sport
): Promise<Team | null> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('teams')
    .select('*')
    .eq('espn_id', espnId)
    .eq('sport', sport)
    .single()

  if (error) {
    if (error.code === 'PGRST116') return null
    console.error('[TEAM] Error fetching team by ESPN ID:', error)
    return null
  }

  return data as Team
}

export async function createTeam(team: TeamInsert): Promise<string | null> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('teams')
    .insert(team)
    .select('id')
    .single()

  if (error) {
    console.error('[TEAM] Error creating team:', error)
    return null
  }

  return data.id
}

export async function updateTeam(
  teamId: string,
  updates: TeamUpdate
): Promise<boolean> {
  const supabase = await createClient()
  const { error } = await supabase
    .from('teams')
    .update(updates)
    .eq('id', teamId)

  if (error) {
    console.error('[TEAM] Error updating team:', error)
    return false
  }

  return true
}

export async function lockTeam(
  teamId: string,
  reason: string,
  lockedUntil?: Date,
  nextGameId?: string
): Promise<boolean> {
  const supabase = await createClient()
  const { error } = await supabase
    .from('teams')
    .update({
      is_locked: true,
      lock_reason: reason,
      locked_until: lockedUntil?.toISOString() || null,
      next_game_id: nextGameId || null,
    })
    .eq('id', teamId)

  if (error) {
    console.error('[TEAM] Error locking team:', error)
    return false
  }

  return true
}

export async function unlockTeam(teamId: string): Promise<boolean> {
  const supabase = await createClient()
  const { error } = await supabase
    .from('teams')
    .update({
      is_locked: false,
      lock_reason: null,
      locked_until: null,
      next_game_id: null,
    })
    .eq('id', teamId)

  if (error) {
    console.error('[TEAM] Error unlocking team:', error)
    return false
  }

  return true
}

export async function getTeamsByIds(teamIds: string[]): Promise<Team[]> {
  if (teamIds.length === 0) return []

  const supabase = await createClient()
  const { data, error } = await supabase
    .from('teams')
    .select('*')
    .in('id', teamIds)

  if (error) {
    console.error('[TEAM] Error fetching teams by IDs:', error)
    return []
  }

  return data as Team[]
}

export async function getEspnTeamMapping(
  sport: Sport
): Promise<Map<number, string>> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('teams')
    .select('id, espn_id')
    .eq('sport', sport)

  if (error) {
    console.error('[TEAM] Error fetching ESPN mapping:', error)
    return new Map()
  }

  return new Map(data.map((t) => [t.espn_id, t.id]))
}
