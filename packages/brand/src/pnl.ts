/** Open-position profit/loss against the remaining shares' cost basis. */
export function unrealizedPnl(value: number, cost: number) {
  const amount = Math.round((value - cost) * 100) / 100
  return {
    amount: Object.is(amount, -0) ? 0 : amount,
    percent: cost > 0 ? ((value - cost) / cost) * 100 : null,
  }
}
