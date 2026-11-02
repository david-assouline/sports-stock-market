import { n, useQuery, type League } from '@/lib/queries'
import { supabase } from '@/lib/supabase'

export interface SeasonWrapped {
  payoutId: string
  sport: League
  seasonYear: number
  champion: {
    id: string
    name: string
    ticker: string
    color: string
    secondary: string | null
  }
  wonShares: number
  wonAmount: number
  retiredShares: number
  trades: number
  teamsBacked: { name: string; ticker: string; shares: number }[]
  bestSale: { team: string; gain: number } | null
  netPnl: number
  players: number
  championHoldersPct: number
}

/** One player's season in a sport; null when they had no part in it. */
export function useSeasonWrapped(payoutId: string) {
  return useQuery(
    `wrapped:${payoutId}`,
    async (): Promise<SeasonWrapped | null> => {
      const { data, error } = await supabase.rpc('get_season_wrapped', {
        p_payout: payoutId,
      })
      if (error) throw new Error(error.message)
      if (!data) return null
      const r = data as {
        payout_id: string
        sport: League
        season_year: number
        champion: SeasonWrapped['champion']
        won_shares: number | string
        won_amount: number | string
        retired_shares: number | string
        trades: number | string
        teams_backed: {
          name: string
          ticker: string
          shares: number | string
        }[]
        best_sale: { team: string; gain: number | string } | null
        net_pnl: number | string
        players: number | string
        champion_holders_pct: number | string
      }
      return {
        payoutId: r.payout_id,
        sport: r.sport,
        seasonYear: n(r.season_year),
        champion: r.champion,
        wonShares: n(r.won_shares),
        wonAmount: n(r.won_amount),
        retiredShares: n(r.retired_shares),
        trades: n(r.trades),
        teamsBacked: r.teams_backed.map((t) => ({ ...t, shares: n(t.shares) })),
        bestSale: r.best_sale
          ? { team: r.best_sale.team, gain: n(r.best_sale.gain) }
          : null,
        netPnl: n(r.net_pnl),
        players: n(r.players),
        championHoldersPct: n(r.champion_holders_pct),
      }
    },
    !!payoutId
  )
}

/** What happened to the player's shares when the season was settled. */
export function settlementLine(
  w: Pick<SeasonWrapped, 'wonShares' | 'retiredShares' | 'champion'>
) {
  const shares = (q: number) => `${q} ${q === 1 ? 'share' : 'shares'}`
  if (w.wonShares > 0)
    return `Your ${shares(w.wonShares)} of the ${w.champion.name} paid out.`
  if (w.retiredShares > 0)
    return `${shares(w.retiredShares)} retired when the season ended.`
  return 'You had sold out before the final.'
}
