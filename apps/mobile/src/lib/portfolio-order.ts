/**
 * Pure rules for one-tap portfolio orders (copy a player, starter portfolio).
 * No React Native imports, so the unit tests can load this file directly.
 */

/** Show the starter card to players with coins waiting and almost no teams. */
export const STARTER_MIN_BALANCE = 500
export const STARTER_MAX_HOLDINGS_VALUE = 200
export const STARTER_BUDGET = 500

export function showStarterPortfolio({
  balance,
  holdingsValue,
}: {
  balance: number
  holdingsValue: number
}): boolean {
  if (!Number.isFinite(balance) || !Number.isFinite(holdingsValue)) return false
  return (
    balance >= STARTER_MIN_BALANCE && holdingsValue < STARTER_MAX_HOLDINGS_VALUE
  )
}

export const BUDGET_PRESETS = [100, 250, 500] as const

export interface BudgetOption {
  key: string
  label: string
  amount: number
}

/** Fixed amounts the player can afford, then "All" (the whole balance). */
export function budgetOptions(balance: number): BudgetOption[] {
  if (!Number.isFinite(balance) || balance < 1) return []
  const all = Math.floor(balance * 100) / 100
  const fixed = BUDGET_PRESETS.filter((amount) => amount < all).map(
    (amount) => ({ key: String(amount), label: String(amount), amount })
  )
  return [...fixed, { key: 'all', label: 'All', amount: all }]
}

/** The preferred amount if affordable, else the closest option below it. */
export function defaultBudget(balance: number, preferred: number): number {
  const options = budgetOptions(balance)
  const fit = options.filter((o) => o.amount <= preferred)
  return (fit.at(-1) ?? options[0])?.amount ?? 0
}

export interface OrderLeg {
  teamId: string
  fullName: string
  teamName: string
  ticker: string
  league: 'NFL' | 'NBA' | 'NHL' | 'MLB'
  color: string
  secondaryColor: string | null
  price: number
  quantity: number
  cost: number
}

export interface PortfolioOrder {
  status: 'PREVIEW' | 'BOUGHT'
  legs: OrderLeg[]
  spent: number
  balanceAfter: number
  isFirstTrade: boolean
  sourceUsername: string | null
  /** Teams the copied player holds; more than legs.length means some were left out. */
  sourceTeamCount: number | null
}

const num = (v: unknown) => {
  const value = Number(v ?? 0)
  return Number.isFinite(value) ? value : 0
}

interface LegJson {
  team_id: string
  full_name: string
  team_name: string
  ticker: string
  sport: OrderLeg['league']
  color: string
  secondary_color: string | null
  price: number | string
  quantity: number | string
  cost: number | string
}

/** Normalizes copy_portfolio / starter_portfolio JSON. */
export function parsePortfolioOrder(raw: unknown): PortfolioOrder {
  const data = (raw ?? {}) as Record<string, unknown>
  if (data.status !== 'PREVIEW' && data.status !== 'BOUGHT')
    throw new Error('Unexpected order response')
  const legs = Array.isArray(data.legs) ? (data.legs as LegJson[]) : []
  return {
    status: data.status,
    legs: legs.map((l) => ({
      teamId: l.team_id,
      fullName: l.full_name,
      teamName: l.team_name,
      ticker: l.ticker,
      league: l.sport,
      color: l.color,
      secondaryColor: l.secondary_color ?? null,
      price: num(l.price),
      quantity: num(l.quantity),
      cost: num(l.cost),
    })),
    spent: num(data.spent),
    balanceAfter: num(data.balance_after),
    isFirstTrade: data.is_first_trade === true,
    sourceUsername:
      typeof data.source_username === 'string' ? data.source_username : null,
    sourceTeamCount:
      data.source_team_count === undefined || data.source_team_count === null
        ? null
        : num(data.source_team_count),
  }
}

/** How many of the copied player's teams the order leaves out. */
export function teamsLeftOut(order: PortfolioOrder): number {
  if (order.sourceTeamCount === null) return 0
  return Math.max(0, order.sourceTeamCount - order.legs.length)
}
