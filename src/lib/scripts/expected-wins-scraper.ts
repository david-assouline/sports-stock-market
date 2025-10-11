import * as cheerio from 'cheerio'

export interface TeamExpectedWins {
  team: string
  expectedWins: number // The over/under line (e.g., 9.5)
  overOdds?: string // Optional: Over odds (e.g., "-115")
  underOdds?: string // Optional: Under odds (e.g., "-105")
}

/**
 * Scrapes NFL regular season win totals from Covers.com.
 * Uses lightweight fetch + HTML parsing (works reliably on Vercel).
 */
export async function scrapeNFLWinTotals(): Promise<TeamExpectedWins[]> {
  try {
    console.log('[SCRAPER] Fetching NFL win totals from Covers.com...')

    // Fetch the HTML
    const response = await fetch(
      'https://www.covers.com/nfl/nfl-odds-win-totals',
      {
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        },
      }
    )

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}: ${response.statusText}`)
    }

    const html = await response.text()
    const $ = cheerio.load(html)

    const data: TeamExpectedWins[] = []

    // Find all table rows (adjust selector based on actual site structure)
    $('table tr, tbody tr').each((index, row) => {
      if (index === 0) return // Skip header row

      const cells = $(row).find('td, th')
      if (cells.length < 4) return // Need at least 4 columns

      // Extract team name (first cell)
      const teamCell = cells.eq(0)
      let team = teamCell.text().trim()
      // Clean up: remove parentheses with abbreviations, extra whitespace
      team = team.replace(/\s*\([^)]*\)/g, '').trim()
      if (!team || team.length < 2) return

      // Extract line (second cell)
      const lineText = cells.eq(1).text().trim()
      const lineMatch = lineText.match(/(\d+\.?\d*)/)
      const matchedValue = lineMatch?.[1]
      if (!matchedValue) return
      const expectedWins = parseFloat(matchedValue)
      if (isNaN(expectedWins)) return

      // Extract odds (third and fourth cells)
      const overOdds = cells.eq(2).text().trim() || undefined
      const underOdds = cells.eq(3).text().trim() || undefined

      data.push({
        team,
        expectedWins,
        overOdds,
        underOdds,
      })
    })

    console.log(`[SCRAPER] Scraped ${data.length} teams`)
    return data
  } catch (error) {
    console.error('[SCRAPER] Scraping failed:', error)
    return []
  }
}

// Example usage
;(async () => {
  const winTotals = await scrapeNFLWinTotals()
  console.log(JSON.stringify(winTotals, null, 2))

  // Optional: Save to JSON file
  // await fs.writeFile('nfl-win-totals.json', JSON.stringify(winTotals, null, 2));
})()
