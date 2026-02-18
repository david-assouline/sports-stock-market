export function normalizeMatchupSlug(abbr1: string, abbr2: string): string {
  const sorted = [abbr1.toLowerCase(), abbr2.toLowerCase()].sort()
  return `${sorted[0]}-vs-${sorted[1]}`
}

export function parseMatchupSlug(
  slug: string
): { team1: string; team2: string } | null {
  const match = slug.match(/^([a-z]{2,4})-vs-([a-z]{2,4})$/)
  if (!match || !match[1] || !match[2]) return null
  return { team1: match[1].toUpperCase(), team2: match[2].toUpperCase() }
}

export function isCanonicalOrder(abbr1: string, abbr2: string): boolean {
  return abbr1.toLowerCase() < abbr2.toLowerCase()
}

export function generateAllPairs(
  abbreviations: string[]
): Array<{ team1: string; team2: string; slug: string }> {
  const sorted = [...abbreviations].sort((a, b) =>
    a.toLowerCase().localeCompare(b.toLowerCase())
  )
  const pairs: Array<{ team1: string; team2: string; slug: string }> = []
  for (let i = 0; i < sorted.length; i++) {
    for (let j = i + 1; j < sorted.length; j++) {
      const t1 = sorted[i]!
      const t2 = sorted[j]!
      pairs.push({
        team1: t1,
        team2: t2,
        slug: normalizeMatchupSlug(t1, t2),
      })
    }
  }
  return pairs
}
