import { randomInt } from 'node:crypto'

/** All arithmetic uses integer cents; share quantities are whole numbers. */
export function planPortfolio(balance, teams, pick = randomInt) {
  if (!Number.isSafeInteger(balance) || balance < 0) {
    throw new Error('Balance must be nonnegative integer cents')
  }
  if (teams.some((t) => !Number.isSafeInteger(t.cents) || t.cents < 50)) {
    throw new Error('Prices must be integer cents at or above the buy floor')
  }
  if (new Set(teams.map((t) => t.id)).size !== teams.length) {
    throw new Error('Duplicate team')
  }
  const affordable = shuffle(
    teams.filter((t) => t.cents <= balance),
    pick
  )
  if (!affordable.length) return { positions: [], spent: 0, remainder: balance }
  const quantities = new Map()
  const add = (team, quantity) => {
    quantities.set(team.id, (quantities.get(team.id) ?? 0) + quantity)
  }
  // Spread 80–95% of the balance over 5–12 random teams with random
  // (Dirichlet-style) weights, so both the mix and the sizes differ per user.
  const count = Math.min(5 + pick(8), affordable.length)
  const chosen = affordable.slice(0, count)
  const weights = chosen.map(() => -Math.log((pick(1_000_000) + 1) / 1_000_001))
  const total = weights.reduce((sum, w) => sum + w, 0)
  const budget = Math.floor((balance * (80 + pick(16))) / 100)
  let remaining = balance
  chosen.forEach((team, i) => {
    const quantity = Math.floor((budget * weights[i]) / total / team.cents)
    if (quantity > 0) {
      add(team, quantity)
      remaining -= quantity * team.cents
    }
  })
  // Spend what is left to the cent where whole shares allow it. The change is
  // made from random teams (mostly ones already picked), never "fewest shares",
  // which always reached for the priciest team and made portfolios look alike.
  let tail = exactChange(remaining, affordable, quantities, pick)
  if (tail.spent !== remaining) {
    // The random prefix can obstruct a full spend; then re-solve the whole
    // balance. Maximum spend takes precedence over the prefix.
    const whole = exactChange(balance, affordable, new Map(), pick)
    if (whole.spent > balance - remaining + tail.spent) {
      quantities.clear()
      remaining = balance
      tail = whole
    }
  }
  for (const { team, quantity } of tail.positions) add(team, quantity)
  remaining -= tail.spent
  const positions = affordable
    .filter((t) => quantities.has(t.id))
    .map((t) => ({
      team_id: t.id,
      quantity: quantities.get(t.id),
      price: t.cents / 100,
    }))
  return { positions, spent: balance - remaining, remainder: remaining }
}

function shuffle(items, pick) {
  const result = [...items]
  for (let i = result.length - 1; i > 0; i--) {
    const j = pick(i + 1)
    ;[result[i], result[j]] = [result[j], result[i]]
  }
  return result
}

/** Highest reachable amount, built share by share from random valid teams. */
function exactChange(budget, teams, held, pick) {
  if (budget > 2_000_000)
    throw new Error('Allocation budget exceeds audited planner limit')
  const reachable = new Uint8Array(budget + 1)
  reachable[0] = 1
  for (let amount = 1; amount <= budget; amount++) {
    for (const team of teams) {
      if (team.cents <= amount && reachable[amount - team.cents]) {
        reachable[amount] = 1
        break
      }
    }
  }
  let spent = budget
  while (spent > 0 && !reachable[spent]) spent--
  const quantities = new Map()
  for (let amount = spent; amount > 0;) {
    const valid = teams.filter(
      (t) => t.cents <= amount && reachable[amount - t.cents]
    )
    const preferred = valid.filter(
      (t) => held.has(t.id) || quantities.has(t.id)
    )
    // Usually top up a team already in the portfolio; sometimes add a new one.
    const pool = preferred.length && pick(5) > 0 ? preferred : valid
    const team = pool[pick(pool.length)]
    quantities.set(team.id, (quantities.get(team.id) ?? 0) + 1)
    amount -= team.cents
  }
  return {
    spent,
    positions: teams
      .filter((t) => quantities.has(t.id))
      .map((team) => ({ team, quantity: quantities.get(team.id) })),
  }
}
