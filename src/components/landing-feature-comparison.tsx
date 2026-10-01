import { Check, Minus } from 'lucide-react'

interface ComparisonRow {
  feature: string
  sportyStocks: boolean | string
  sportsBetting: boolean | string
}

const comparisonData: ComparisonRow[] = [
  {
    feature: 'Play money only, nothing real at risk',
    sportyStocks: true,
    sportsBetting: false,
  },
  {
    feature: 'Own shares of your team',
    sportyStocks: true,
    sportsBetting: false,
  },
  {
    feature: 'A season-long strategy game',
    sportyStocks: true,
    sportsBetting: false,
  },
  {
    feature: 'Trade and adjust anytime',
    sportyStocks: true,
    sportsBetting: false,
  },
  {
    feature: '100 SC per share when your team wins it all',
    sportyStocks: true,
    sportsBetting: false,
  },
  {
    feature: 'Ways to win',
    sportyStocks: 'Trading + championships',
    sportsBetting: 'One bet, one outcome',
  },
]

function Cell({ value }: { value: boolean | string }) {
  if (typeof value === 'string') {
    return <span className="text-sm font-medium text-foreground">{value}</span>
  }
  return value ? (
    <span className="flex h-8 w-8 items-center justify-center rounded-full bg-ink text-on-ink">
      <Check className="h-4 w-4" aria-hidden="true" />
      <span className="sr-only">Yes</span>
    </span>
  ) : (
    <span className="flex h-8 w-8 items-center justify-center rounded-full bg-background text-text-3">
      <Minus className="h-4 w-4" aria-hidden="true" />
      <span className="sr-only">No</span>
    </span>
  )
}

export function LandingFeatureComparison() {
  return (
    <section className="w-full space-y-8" aria-labelledby="comparison-heading">
      <div className="space-y-4 text-center">
        <p className="font-mono text-xs uppercase tracking-[0.12em] text-text-3">
          Not a sportsbook
        </p>
        <h2
          id="comparison-heading"
          className="text-3xl font-extrabold leading-none tracking-[-0.045em] sm:text-4xl"
        >
          Why Sporty Stocks over sports betting?
        </h2>
        <p className="mx-auto max-w-2xl text-lg text-text-2">
          Build a portfolio of the teams you love, not a bet slip. A free game
          played with Sporty Coins, never real money.
        </p>
      </div>

      <div className="mx-auto max-w-4xl overflow-x-auto rounded-xl bg-surface">
        <table className="w-full">
          <thead>
            <tr className="border-b border-border">
              <th
                scope="col"
                className="p-4 text-left font-mono text-xs font-normal uppercase tracking-[0.12em] text-text-3"
              >
                Feature
              </th>
              <th scope="col" className="p-4 text-center">
                <span className="block text-base font-bold">Sporty Stocks</span>
                <span className="block text-xs font-normal text-text-3">
                  Free game, play money
                </span>
              </th>
              <th scope="col" className="p-4 text-center">
                <span className="block text-base font-bold">
                  Sports betting
                </span>
                <span className="block text-xs font-normal text-text-3">
                  Real-money gambling
                </span>
              </th>
            </tr>
          </thead>
          <tbody>
            {comparisonData.map((row) => (
              <tr
                key={row.feature}
                className="border-b border-border last:border-b-0"
              >
                <th
                  scope="row"
                  className="p-4 text-left text-sm font-medium sm:text-base"
                >
                  {row.feature}
                </th>
                <td className="p-4">
                  <div className="flex justify-center text-center">
                    <Cell value={row.sportyStocks} />
                  </div>
                </td>
                <td className="p-4">
                  <div className="flex justify-center text-center">
                    {typeof row.sportsBetting === 'string' ? (
                      <span className="text-sm text-text-3">
                        {row.sportsBetting}
                      </span>
                    ) : (
                      <Cell value={row.sportsBetting} />
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <p className="mx-auto max-w-lg text-center text-sm text-text-3">
        Test your sports knowledge with nothing real on the line. Build your
        portfolio, compete with friends and learn how markets move, all with
        play money.
      </p>
    </section>
  )
}
