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
  // Randomly spread most of the balance over 6–10 teams. Reserve a tail
  // for exact change so whole shares do not leave avoidable unused coins.
  const count = Math.min(6 + pick(5), affordable.length)
  const budget = Math.floor((balance * 0.85) / count)
  let remaining = balance
  for (const team of affordable.slice(0, count)) {
    const quantity = Math.floor(budget / team.cents)
    if (quantity > 0) {
      add(team, quantity)
      remaining -= quantity * team.cents
    }
  }
  let tail = exactChange(remaining, affordable)
  if (tail.spent !== remaining) {
    // If the chosen random prefix obstructs optimal spending, solve the
    // entire balance instead; maximum spend takes precedence over variety.
    const optimal = exactChange(balance, affordable)
    if (optimal.spent > balance - remaining + tail.spent) {
      quantities.clear()
      remaining = balance
      tail = optimal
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

/** Unbounded coin change: highest reachable amount, fewest tail shares. */
function exactChange(budget, teams) {
  if (budget > 2_000_000)
    throw new Error('Allocation budget exceeds audited planner limit')
  const counts = new Int32Array(budget + 1).fill(2_147_483_647)
  const chosen = new Int32Array(budget + 1).fill(-1)
  counts[0] = 0
  for (let amount = 1; amount <= budget; amount++) {
    for (let index = 0; index < teams.length; index++) {
      const price = teams[index].cents
      if (price <= amount && counts[amount - price] + 1 < counts[amount]) {
        counts[amount] = counts[amount - price] + 1
        chosen[amount] = index
      }
    }
  }
  let spent = budget
  while (spent > 0 && chosen[spent] < 0) spent--
  const quantities = new Map()
  for (let amount = spent; amount > 0;) {
    const team = teams[chosen[amount]]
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
