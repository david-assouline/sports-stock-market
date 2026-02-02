import { createClient } from '@/lib/supabase/server'
import type {
  Game,
  GameInsert,
  GameUpdate,
  GameScore,
} from '@/lib/supabase/types'

/**
 * Get a game by its ID (The Odds API game ID)
 */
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

/**
 * Get games by sport title (e.g., "NHL", "NFL")
 */
export async function getGamesBySport(
  sportTitle: string,
  limit: number = 100
): Promise<Game[]> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('games')
    .select('*')
    .eq('sport_title', sportTitle)
    .order('commence_time', { ascending: false })
    .limit(limit)

  if (error) {
    console.error('[GAME] Error fetching games by sport:', error)
    return []
  }

  return data as Game[]
}

/**
 * Get games by team name (searches both home and away)
 */
export async function getGamesByTeam(
  teamName: string,
  limit: number = 20
): Promise<Game[]> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('games')
    .select('*')
    .or(`home_team.eq.${teamName},away_team.eq.${teamName}`)
    .order('commence_time', { ascending: false })
    .limit(limit)

  if (error) {
    console.error('[GAME] Error fetching games by team:', error)
    return []
  }

  return data as Game[]
}

/**
 * Get upcoming games (not completed, ordered by start time)
 */
export async function getUpcomingGames(
  sportTitle: string,
  limit: number = 10
): Promise<Game[]> {
  const supabase = await createClient()
  const now = new Date().toISOString()

  const { data, error } = await supabase
    .from('games')
    .select('*')
    .eq('sport_title', sportTitle)
    .eq('completed', false)
    .gte('commence_time', now)
    .order('commence_time', { ascending: true })
    .limit(limit)

  if (error) {
    console.error('[GAME] Error fetching upcoming games:', error)
    return []
  }

  return data as Game[]
}

/**
 * Get recent completed games
 */
export async function getRecentGames(
  sportTitle: string,
  limit: number = 10
): Promise<Game[]> {
  const supabase = await createClient()

  const { data, error } = await supabase
    .from('games')
    .select('*')
    .eq('sport_title', sportTitle)
    .eq('completed', true)
    .order('commence_time', { ascending: false })
    .limit(limit)

  if (error) {
    console.error('[GAME] Error fetching recent games:', error)
    return []
  }

  return data as Game[]
}

/**
 * Create a new game
 */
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

/**
 * Update an existing game
 */
export async function updateGame(
  gameId: string,
  updates: GameUpdate
): Promise<boolean> {
  const supabase = await createClient()
  const { error } = await supabase
    .from('games')
    .update(updates)
    .eq('id', gameId)

  if (error) {
    console.error('[GAME] Error updating game:', error)
    return false
  }

  return true
}

/**
 * Upsert a game (insert if not exists, update if exists)
 * Uses the API's game ID as the primary key
 */
export async function upsertGame(
  gameData: GameInsert
): Promise<{ created: boolean; updated: boolean }> {
  const supabase = await createClient()

  // Check if game exists
  const existing = await getGameById(gameData.id)

  if (existing) {
    // Check if anything actually changed
    const hasChanges =
      existing.completed !== gameData.completed ||
      existing.last_update !== gameData.last_update ||
      JSON.stringify(existing.scores) !== JSON.stringify(gameData.scores)

    if (!hasChanges) {
      return { created: false, updated: false }
    }

    // Update existing game
    const { error } = await supabase
      .from('games')
      .update({
        completed: gameData.completed,
        scores: gameData.scores,
        last_update: gameData.last_update,
      })
      .eq('id', gameData.id)

    if (error) {
      console.error('[GAME] Error updating game:', error)
      return { created: false, updated: false }
    }

    return { created: false, updated: true }
  } else {
    // Create new game
    const { error } = await supabase.from('games').insert(gameData)

    if (error) {
      console.error('[GAME] Error creating game:', error)
      return { created: false, updated: false }
    }

    return { created: true, updated: false }
  }
}

/**
 * Get all games that are in progress or starting soon
 * Used by team-lock service
 */
export async function getActiveAndUpcomingGames(
  sportTitle: string,
  withinHours: number = 2
): Promise<Game[]> {
  const supabase = await createClient()
  const now = new Date()
  const cutoff = new Date(now.getTime() + withinHours * 60 * 60 * 1000)

  const { data, error } = await supabase
    .from('games')
    .select('*')
    .eq('sport_title', sportTitle)
    .eq('completed', false)
    .lte('commence_time', cutoff.toISOString())

  if (error) {
    console.error('[GAME] Error fetching active/upcoming games:', error)
    return []
  }

  return data as Game[]
}

// Helper functions to extract scores from the scores array

/**
 * Get the score for a specific team from the scores array
 */
export function getTeamScore(
  scores: GameScore[] | null,
  teamName: string
): number | null {
  if (!scores) return null
  const scoreEntry = scores.find((s) => s.name === teamName)
  return scoreEntry ? parseInt(scoreEntry.score, 10) : null
}

/**
 * Get the home team's score
 */
export function getHomeScore(game: Game): number | null {
  return getTeamScore(game.scores, game.home_team)
}

/**
 * Get the away team's score
 */
export function getAwayScore(game: Game): number | null {
  return getTeamScore(game.scores, game.away_team)
}

/**
 * Determine if a game is currently in progress
 * (not completed but has scores)
 */
export function isGameInProgress(game: Game): boolean {
  return !game.completed && game.scores !== null && game.scores.length > 0
}

/**
 * Determine if a game is scheduled (not started)
 */
export function isGameScheduled(game: Game): boolean {
  return !game.completed && (game.scores === null || game.scores.length === 0)
}
