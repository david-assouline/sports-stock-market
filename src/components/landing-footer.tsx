import Link from 'next/link'

export function LandingFooter() {
  return (
    <footer className="w-full border-t bg-background">
      <div className="container mx-auto px-4 py-8">
        <div className="grid grid-cols-2 gap-8 sm:grid-cols-4 mb-8">
          {/* Game */}
          <div>
            <h3 className="text-sm font-semibold mb-3">Game</h3>
            <ul className="space-y-2 text-sm">
              <li>
                <Link
                  href="/market"
                  className="text-muted-foreground transition-colors hover:text-foreground"
                >
                  Market
                </Link>
              </li>
              <li>
                <Link
                  href="/teams"
                  className="text-muted-foreground transition-colors hover:text-foreground"
                >
                  Teams
                </Link>
              </li>
              <li>
                <Link
                  href="/leaderboard"
                  className="text-muted-foreground transition-colors hover:text-foreground"
                >
                  Leaderboard
                </Link>
              </li>
              <li>
                <Link
                  href="/compare"
                  className="text-muted-foreground transition-colors hover:text-foreground"
                >
                  Compare Teams
                </Link>
              </li>
            </ul>
          </div>
          {/* Learn */}
          <div>
            <h3 className="text-sm font-semibold mb-3">Learn</h3>
            <ul className="space-y-2 text-sm">
              <li>
                <Link
                  href="/how-to-play"
                  className="text-muted-foreground transition-colors hover:text-foreground"
                >
                  How to Play
                </Link>
              </li>
              <li>
                <Link
                  href="/learn"
                  className="text-muted-foreground transition-colors hover:text-foreground"
                >
                  Learn Trading
                </Link>
              </li>
              <li>
                <Link
                  href="/glossary"
                  className="text-muted-foreground transition-colors hover:text-foreground"
                >
                  Glossary
                </Link>
              </li>
            </ul>
          </div>
          {/* Leagues */}
          <div>
            <h3 className="text-sm font-semibold mb-3">Leagues</h3>
            <ul className="space-y-2 text-sm">
              <li>
                <Link
                  href="/teams/nfl"
                  className="text-muted-foreground transition-colors hover:text-foreground"
                >
                  NFL Teams
                </Link>
              </li>
              <li>
                <Link
                  href="/teams/nhl"
                  className="text-muted-foreground transition-colors hover:text-foreground"
                >
                  NHL Teams
                </Link>
              </li>
              <li>
                <Link
                  href="/teams/nba"
                  className="text-muted-foreground transition-colors hover:text-foreground"
                >
                  NBA Teams
                </Link>
              </li>
            </ul>
          </div>
          {/* Legal */}
          <div>
            <h3 className="text-sm font-semibold mb-3">Company</h3>
            <ul className="space-y-2 text-sm">
              <li>
                <Link
                  href="/about"
                  className="text-muted-foreground transition-colors hover:text-foreground"
                >
                  About
                </Link>
              </li>
              <li>
                <Link
                  href="/contact"
                  className="text-muted-foreground transition-colors hover:text-foreground"
                >
                  Contact
                </Link>
              </li>
              <li>
                <Link
                  href="/privacy"
                  className="text-muted-foreground transition-colors hover:text-foreground"
                >
                  Privacy Policy
                </Link>
              </li>
              <li>
                <Link
                  href="/terms"
                  className="text-muted-foreground transition-colors hover:text-foreground"
                >
                  Terms of Service
                </Link>
              </li>
            </ul>
          </div>
        </div>
        <div className="border-t pt-4 text-center text-xs text-muted-foreground">
          Sporty Stocks is a free fantasy game using play money only. No real
          money involved.
        </div>
      </div>
    </footer>
  )
}
