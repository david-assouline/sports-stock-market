import { useAuth } from '@/lib/auth'
import { useMarket, type MarketTeam } from '@/lib/queries'

/**
 * The signed-in player's favorite team (picked in onboarding or Edit
 * profile), with its colors (`color`, `secondaryColor`), or null when they
 * skipped it, are signed out, or the market hasn't loaded yet.
 *
 * This is the hook for future personalization: anything that should take on
 * the player's team colors reads them from here. Nothing applies it yet.
 * Call it from a screen (it loads the market through useQuery).
 */
export function useFavoriteTeam(): MarketTeam | null {
  const { profile } = useAuth()
  const id = profile?.favorite_team_id ?? null
  const market = useMarket(!!id)
  if (!id) return null
  return market.data?.find((t) => t.id === id) ?? null
}
