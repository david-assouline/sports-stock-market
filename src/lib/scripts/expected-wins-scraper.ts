import puppeteerCore from 'puppeteer-core'
import type { Browser, Page } from 'puppeteer-core'

export interface TeamExpectedWins {
  team: string
  expectedWins: number // The over/under line (e.g., 9.5)
  overOdds?: string // Optional: Over odds (e.g., "-115")
  underOdds?: string // Optional: Under odds (e.g., "-105")
}

/**
 * Scrapes NFL regular season win totals from Covers.com.
 * Works in both local development and serverless environments (Vercel).
 */
export async function scrapeNFLWinTotals(): Promise<TeamExpectedWins[]> {
  let browser: Browser | null = null
  try {
    // Detect if running in serverless environment (Vercel)
    const isServerless =
      !!process.env.VERCEL || !!process.env.AWS_LAMBDA_FUNCTION_NAME

    if (isServerless) {
      // Use @sparticuz/chromium for serverless
      const chromium = await import('@sparticuz/chromium')
      browser = await puppeteerCore.launch({
        args: chromium.default.args,
        executablePath: await chromium.default.executablePath(),
        headless: true,
      })
    } else {
      // Use local Chrome for development
      const puppeteer = await import('puppeteer')
      browser = await puppeteer.default.launch({
        headless: true,
        args: ['--no-sandbox', '--disable-setuid-sandbox'],
      })
    }

    const page: Page = await browser.newPage()

    // Navigate to the page and wait for network to idle
    await page.goto('https://www.covers.com/nfl/nfl-odds-win-totals', {
      waitUntil: 'networkidle2',
      timeout: 30000,
    })

    // Wait for the table to load (adjust selector if needed)
    // Common Covers.com selectors: '.table-win-totals', '.odds-table', or 'table'
    await page.waitForSelector(
      'table, .table, [data-testid="win-totals-table"]',
      { timeout: 10000 }
    )

    // Extract data using page.evaluate
    const data: TeamExpectedWins[] = await page.evaluate(() => {
      // Adjust these selectors based on actual HTML structure
      // Typical: rows are <tr>, team in first <td> (or <th>), win total in second, over in third, under in fourth
      const rows = Array.from(
        document.querySelectorAll('table tr, .table-row, tbody tr')
      )

      // Skip header row if present (e.g., first row with 'Team' header)
      const dataRows = rows.slice(1) // Assuming first row is header

      return dataRows
        .map((row: Element): TeamExpectedWins | null => {
          const cells = row.querySelectorAll('td, th')
          if (cells.length < 4) return null // Skip invalid rows (need at least team, total, over, under)

          // Extract team name (first cell, strip extras like logos or abbreviations)
          const firstCell = cells[0]
          if (!firstCell) return null
          const teamCell =
            firstCell.querySelector(
              '.team-name, .participant, a, span, strong'
            ) || firstCell
          let team = teamCell.textContent?.trim()
          // Clean up common patterns, e.g., remove "(ARI)" or full names if abbreviated
          team = team?.replace(/\s*\([^)]*\)/g, '').trim()
          if (!team || team.length < 2) return null // Skip headers/empty

          // Extract line (e.g., "9.5" from second cell)
          const secondCell = cells[1]
          if (!secondCell) return null
          const lineCell = secondCell.textContent?.trim() || ''
          const lineMatch = lineCell.match(/(\d+\.?\d*)/)
          const matchedValue = lineMatch?.[1]
          if (!matchedValue) return null
          const expectedWins = parseFloat(matchedValue)
          if (isNaN(expectedWins)) return null

          // Extract over/under odds (third and fourth cells, trim whitespace)
          const overOdds = cells[2]?.textContent?.trim()
          const underOdds = cells[3]?.textContent?.trim()

          return {
            team,
            expectedWins,
            overOdds: overOdds || undefined,
            underOdds: underOdds || undefined,
          }
        })
        .filter((item): item is TeamExpectedWins => item !== null)
    })

    console.log(`Scraped ${data.length} teams.`)
    return data
  } catch (error) {
    console.error('Scraping failed:', error)
    return []
  } finally {
    if (browser) {
      await browser.close()
    }
  }
}

// Example usage
;(async () => {
  const winTotals = await scrapeNFLWinTotals()
  console.log(JSON.stringify(winTotals, null, 2))

  // Optional: Save to JSON file
  // await fs.writeFile('nfl-win-totals.json', JSON.stringify(winTotals, null, 2));
})()
