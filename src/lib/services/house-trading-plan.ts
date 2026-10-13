/**
 * HOUSE TRADING PLAN
 *
 * Picks the trades house accounts make on one cron tick. Pure: the caller
 * supplies accounts, tradable teams and a random source, so runs are testable.
 * Amounts are integer cents; quantities stay within the 1–500 trade limit.
 */

export interface HouseAccount {
  id: string
  balanceCents: number
  holdings: { teamId: string; quantity: number }[]
}

export interface TradableTeam {
  id: string
  priceCents: number
}

export interface HouseTrade {
  userId: string
  teamId: string
  side: 'buy' | 'sell'
  quantity: number
}

/** Returns an integer in [0, max). */
export type Pick = (max: number) => number

const MIN_BUY_CENTS = 50
const MAX_QUANTITY = 500

export function planHouseTrades(
  accounts: HouseAccount[],
  teams: TradableTeam[],
  pick: Pick
): HouseTrade[] {
  const buyable = teams.filter((t) => t.priceCents >= MIN_BUY_CENTS)
  const tradable = new Set(teams.map((t) => t.id))
  // Irregular pace: most ticks have one or two trades, some none, a few three.
  const count = Math.min([0, 1, 1, 1, 2, 2, 3][pick(7)] ?? 0, accounts.length)
  const traders = shuffle(accounts, pick).slice(0, count)
  const trades: HouseTrade[] = []
  for (const account of traders) {
    const sellable = account.holdings.filter(
      (h) => h.quantity > 0 && tradable.has(h.teamId)
    )
    const wantsToSell =
      sellable.length > 0 && (pick(100) < 40 || account.balanceCents < 2_000)
    if (wantsToSell) {
      const holding = sellable[pick(sellable.length)]
      if (!holding) continue
      // Trim a quarter to all of the position.
      const share = 25 + pick(76)
      const quantity = Math.min(
        holding.quantity,
        MAX_QUANTITY,
        Math.max(1, Math.round((holding.quantity * share) / 100))
      )
      trades.push({
        userId: account.id,
        teamId: holding.teamId,
        side: 'sell',
        quantity,
      })
      continue
    }
    const affordable = buyable.filter(
      (t) => t.priceCents <= account.balanceCents
    )
    if (!affordable.length) continue
    const team = affordable[pick(affordable.length)]
    if (!team) continue
    // Spend 3–20% of the balance, at least one share.
    const budget = Math.floor((account.balanceCents * (3 + pick(18))) / 100)
    const quantity = Math.min(
      MAX_QUANTITY,
      Math.max(1, Math.floor(budget / team.priceCents))
    )
    if (quantity * team.priceCents > account.balanceCents) continue
    trades.push({ userId: account.id, teamId: team.id, side: 'buy', quantity })
  }
  return trades
}

function shuffle<T>(items: T[], pick: Pick): T[] {
  const result = [...items]
  for (let i = result.length - 1; i > 0; i--) {
    const j = pick(i + 1)
    const a = result[i]
    const b = result[j]
    if (a === undefined || b === undefined) continue
    result[i] = b
    result[j] = a
  }
  return result
}
