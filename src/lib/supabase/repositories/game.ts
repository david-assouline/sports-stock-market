import { createClient } from '@/lib/supabase/server'
import type {
  Game,
  GameInsert,
  GameUpdate,
  GameStatus,
  Sport,
} from '@/lib/supabase/types'

export async function getGameById(gameId: string): Promise<Game | null> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('games')
    .select('*')
    .eq('id', gameId)
    .single()

  if (error) {
    if (error.code === 'PGRST116') return null
    console.error('[GAME] Error fetching game:', error)
    return null
  }

  return data as Game
}

export async function getGameByExternalId(
  externalGameId: string
): Promise<Game | null> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('games')
    .select('*')
    .eq('external_game_id', externalGameId)
    .single()

  if (error) {
    if (error.code === 'PGRST116') return null
    console.error('[GAME] Error fetching game by external ID:', error)
    return null
  }

  return data as Game
}

export async function getGamesBySport(
  sport: Sport,
  limit: number = 100
): Promise<Game[]> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('games')
    .select('*')
    .eq('sport', sport)
    .order('game_date', { ascending: false })
    .limit(limit)

  if (error) {
    console.error('[GAME] Error fetching games by sport:', error)
    return []
  }

  return data as Game[]
}

export async function getGamesByTeam(
  teamId: string,
  limit: number = 20
): Promise<Game[]> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('games')
    .select('*')
    .or(`home_team_id.eq.${teamId},away_team_id.eq.${teamId}`)
    .order('game_date', { ascending: false })
    .limit(limit)

  if (error) {
    console.error('[GAME] Error fetching games by team:', error)
    return []
  }

  return data as Game[]
}

export async function getUpcomingGames(
  sport: Sport,
  limit: number = 10
): Promise<Game[]> {
  const supabase = await createClient()
  const now = new Date().toISOString()

  const { data, error } = await supabase
    .from('games')
    .select('*')
    .eq('sport', sport)
    .eq('status', 'SCHEDULED')
    .gte('game_date', now)
    .order('game_date', { ascending: true })
    .limit(limit)

  if (error) {
    console.error('[GAME] Error fetching upcoming games:', error)
    return []
  }

  return data as Game[]
}

export async function getRecentGames(
  sport: Sport,
  limit: number = 10
): Promise<Game[]> {
  const supabase = await createClient()

  const { data, error } = await supabase
    .from('games')
    .select('*')
    .eq('sport', sport)
    .eq('status', 'FINAL')
    .order('game_date', { ascending: false })
    .limit(limit)

  if (error) {
    console.error('[GAME] Error fetching recent games:', error)
    return []
  }

  return data as Game[]
}

export async function createGame(game: GameInsert): Promise<string | null> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('games')
    .insert(game)
    .select('id')
    .single()

  if (error) {
    console.error('[GAME] Error creating game:', error)
    return null
  }

  return data.id
}

export async function updateGame(
  gameId: string,
  updates: GameUpdate
): Promise<boolean> {
  const supabase = await createClient()
  const { error } = await supabase
    .from('games')
    .update({
      ...updates,
      updated_at: new Date().toISOString(),
    })
    .eq('id', gameId)

  if (error) {
    console.error('[GAME] Error updating game:', error)
    return false
  }

  return true
}

export async function upsertGame(
  externalGameId: string,
  gameData: GameInsert
): Promise<{ created: boolean; updated: boolean }> {
  const supabase = await createClient()

  // Check if game exists
  const existing = await getGameByExternalId(externalGameId)

  if (existing) {
    // Update existing game
    const { error } = await supabase
      .from('games')
      .update({
        ...gameData,
        updated_at: new Date().toISOString(),
      })
      .eq('external_game_id', externalGameId)

    if (error) {
      console.error('[GAME] Error updating game:', error)
      return { created: false, updated: false }
    }

    return { created: false, updated: true }
  } else {
    // Create new game
    const { error } = await supabase.from('games').insert({
      ...gameData,
      external_game_id: externalGameId,
    })

    if (error) {
      console.error('[GAME] Error creating game:', error)
      return { created: false, updated: false }
    }

    return { created: true, updated: false }
  }
}

export async function getGamesByStatus(
  status: GameStatus,
  sport?: Sport
): Promise<Game[]> {
  const supabase = await createClient()
  let query = supabase.from('games').select('*').eq('status', status)

  if (sport) {
    query = query.eq('sport', sport)
  }

  const { data, error } = await query.order('game_date', { ascending: false })

  if (error) {
    console.error('[GAME] Error fetching games by status:', error)
    return []
  }

  return data as Game[]
}

export async function getGamesBySeason(
  sport: Sport,
  seasonYear: number,
  seasonType: number,
  week?: number
): Promise<Game[]> {
  const supabase = await createClient()
  let query = supabase
    .from('games')
    .select('*')
    .eq('sport', sport)
    .eq('season_year', seasonYear)
    .eq('season_type', seasonType)

  if (week !== undefined) {
    query = query.eq('week', week)
  }

  const { data, error } = await query.order('game_date', { ascending: true })

  if (error) {
    console.error('[GAME] Error fetching games by season:', error)
    return []
  }

  return data as Game[]
}
