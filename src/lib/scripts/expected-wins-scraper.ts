import * as cheerio from 'cheerio'

export interface TeamExpectedWins {
  expectedWins: number
  team: string // Team name matching database team_name field (e.g., "Bills", "Jets")
  wins: number // Expected wins calculated from odds
  overOdds?: string // Optional: kept for backwards compatibility
  underOdds?: string // Optional: kept for backwards compatibility
}

/**
 * Convert American odds to implied probability
 */
function oddsToImpliedProbability(odds: number): number {
  if (odds > 0) {
    // Positive odds: +125 means you win $125 on a $100 bet
    return 100 / (odds + 100)
  } else {
    // Negative odds: -145 means you need to bet $145 to win $100
    return Math.abs(odds) / (Math.abs(odds) + 100)
  }
}

/**
 * Calculate expected wins from a line and its odds
 */
function calculateExpectedValue(line: number, overOdds: number): number {
  const overProbability = oddsToImpliedProbability(overOdds)

  // Simple estimation: if over probability is high (negative odds),
  // expected value is above the line, and vice versa
  // Expected value ≈ line + (overProbability - 0.5) * adjustment
  // Using a conservative adjustment of 2 wins (reasonable spread around the line)
  const adjustment = (overProbability - 0.5) * 2

  return line + adjustment
}

/**
 * Scrapes NFL regular season win totals from Vegas Insider.
 * Uses lightweight fetch + HTML parsing (works reliably on Vercel).
 * Returns team names that match the database team_name field.
 */
export async function scrapeNFLWinTotals(): Promise<TeamExpectedWins[]> {
  try {
    console.log('[SCRAPER] Fetching NFL win totals from Vegas Insider...')

    const url = 'https://www.vegasinsider.com/nfl/odds/win-totals/'

    // Fetch the HTML
    const response = await fetch(url, {
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
      },
    })

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}: ${response.statusText}`)
    }

    const html = await response.text()
    const $ = cheerio.load(html)

    const results: TeamExpectedWins[] = []

    // Extract from the table with id="table-total-wins"
    $('#table-total-wins tbody tr[data-name]').each((_i, row) => {
      // Get team name from the team-name link
      const teamName = $(row).find('.team-name span').text().trim()

      if (!teamName) return

      // Collect all lines with their odds
      const lines: { total: number; odds: number; expectedValue: number }[] = []

      $(row)
        .find('.game-odds')
        .each((_j, cell) => {
          const dataValues = $(cell).find('.data-value')

          if (dataValues.length >= 2) {
            const lineText = $(dataValues[0]).text().trim()
            const oddsText = $(dataValues[1]).text().trim()

            // Parse line (e.g., "o11.5" -> 11.5)
            if (lineText.startsWith('o')) {
              const total = parseFloat(lineText.substring(1))

              // Parse odds (e.g., "+125" -> 125, "-145" -> -145)
              const odds = parseFloat(oddsText)

              if (!isNaN(total) && !isNaN(odds)) {
                const expectedValue = calculateExpectedValue(total, odds)
                lines.push({ total, odds, expectedValue })
              }
            }
          }
        })

      if (lines.length > 0) {
        // Calculate the average expected value across all bookmakers
        const avgExpectedValue =
          lines.reduce((sum, line) => sum + line.expectedValue, 0) /
          lines.length

        const roundedWins = Math.round(avgExpectedValue * 10) / 10

        results.push({
          team: teamName,
          expectedWins: roundedWins,
          wins: roundedWins,
        })
      }
    })

    console.log(`[SCRAPER] Scraped ${results.length} teams`)
    return results
  } catch (error) {
    console.error('[SCRAPER] Scraping failed:', error)
    return []
  }
}

// Example usage (only runs when executed directly, not when imported)
if (require.main === module) {
  ;(async () => {
    const winTotals = await scrapeNFLWinTotals()
    console.log(JSON.stringify(winTotals, null, 2))
  })()
}
