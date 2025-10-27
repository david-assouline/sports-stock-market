import { Check, X } from 'lucide-react'

interface ComparisonRow {
  feature: string
  sportyStocks: boolean | string
  sportsBetting: boolean | string
}

const comparisonData: ComparisonRow[] = [
  {
    feature: 'Play Money - Zero Risk',
    sportyStocks: true,
    sportsBetting: false,
  },
  {
    feature: 'Own Team Shares',
    sportyStocks: true,
    sportsBetting: false,
  },
  {
    feature: 'Long-term Strategy Game',
    sportyStocks: true,
    sportsBetting: false,
  },
  {
    feature: 'Trade & Adjust Anytime',
    sportyStocks: true,
    sportsBetting: false,
  },
  {
    feature: 'Earn Virtual Dividends',
    sportyStocks: true,
    sportsBetting: false,
  },
  {
    feature: 'Ways to Win',
    sportyStocks: 'Trading + Dividends + Championships',
    sportsBetting: 'Single Bet Outcome',
  },
]

export function LandingFeatureComparison() {
  return (
    <section className="w-full space-y-8" aria-label="Feature comparison">
      <div className="text-center space-y-4">
        <h2 className="text-3xl font-bold">
          Why Sporty Stocks over traditional Sports Betting?
        </h2>
        <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
          A risk-free fantasy game where you build a portfolio, not place bets.
          All the fun of sports investing combined with sports.
        </p>
      </div>

      <div className="max-w-4xl mx-auto overflow-hidden rounded-lg border">
        <table className="w-full">
          <thead>
            <tr className="border-b bg-muted/50">
              <th className="p-4 text-left font-semibold">Feature</th>
              <th className="p-4 text-center font-semibold">
                <div className="flex flex-col items-center gap-1">
                  <span className="text-lg">Sporty Stocks</span>
                  <span className="text-xs font-normal text-muted-foreground">
                    Strategy & Competition
                  </span>
                </div>
              </th>
              <th className="p-4 text-center font-semibold">
                <div className="flex flex-col items-center gap-1">
                  <span className="text-lg">Sports Betting</span>
                  <span className="text-xs font-normal text-muted-foreground">
                    Real Money Gambling
                  </span>
                </div>
              </th>
            </tr>
          </thead>
          <tbody>
            {comparisonData.map((row, index) => (
              <tr
                key={row.feature}
                className={`border-b transition-colors hover:bg-muted/50 ${
                  index % 2 === 0 ? 'bg-card' : 'bg-muted/20'
                }`}
              >
                <td className="p-4 font-medium">{row.feature}</td>
                <td className="p-4">
                  <div className="flex justify-center">
                    {typeof row.sportyStocks === 'boolean' ? (
                      row.sportyStocks ? (
                        <div className="flex h-8 w-8 items-center justify-center rounded-full bg-green-500/10">
                          <Check className="h-5 w-5 text-green-500" />
                        </div>
                      ) : (
                        <div className="flex h-8 w-8 items-center justify-center rounded-full bg-red-500/10">
                          <X className="h-5 w-5 text-red-500" />
                        </div>
                      )
                    ) : (
                      <span className="text-sm text-center text-green-600 font-medium">
                        {row.sportyStocks}
                      </span>
                    )}
                  </div>
                </td>
                <td className="p-4">
                  <div className="flex justify-center">
                    {typeof row.sportsBetting === 'boolean' ? (
                      row.sportsBetting ? (
                        <div className="flex h-8 w-8 items-center justify-center rounded-full bg-green-500/10">
                          <Check className="h-5 w-5 text-green-500" />
                        </div>
                      ) : (
                        <div className="flex h-8 w-8 items-center justify-center rounded-full bg-red-500/10">
                          <X className="h-5 w-5 text-red-500" />
                        </div>
                      )
                    ) : (
                      <span className="text-sm text-center text-muted-foreground">
                        {row.sportsBetting}
                      </span>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="flex justify-center">
        <p className="text-sm text-muted-foreground max-w-lg text-center">
          Test your sports knowledge with zero risk. Build your portfolio,
          compete with friends, and master market strategy—all with play money.
          It&apos;s sports betting meets the stock market.
        </p>
      </div>
    </section>
  )
}
