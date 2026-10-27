/**
 * Browser-side draft memory: a random token that stands in for an account,
 * and the drafts this browser finished (so a result page knows it's yours).
 * Storage can be blocked; then the token lives for this page view only.
 */
const TOKEN_KEY = 'sporty.draft-token.v1'
const MINE_KEY = 'sporty.draft-mine.v1'
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

let memoryToken: string | null = null

export function getWebToken(): string {
  try {
    const stored = window.localStorage.getItem(TOKEN_KEY)
    if (stored && UUID.test(stored)) return stored
    const token = crypto.randomUUID()
    window.localStorage.setItem(TOKEN_KEY, token)
    return token
  } catch {
    memoryToken ??= crypto.randomUUID()
    return memoryToken
  }
}

interface Mine {
  id: string
  day: string
}

function readMine(): Mine[] {
  try {
    const raw = window.localStorage.getItem(MINE_KEY)
    const parsed: unknown = raw ? JSON.parse(raw) : []
    return Array.isArray(parsed)
      ? parsed.filter(
          (m): m is Mine =>
            !!m &&
            typeof m === 'object' &&
            typeof (m as Mine).id === 'string' &&
            typeof (m as Mine).day === 'string'
        )
      : []
  } catch {
    return []
  }
}

export function rememberMine(id: string, day: string) {
  try {
    const next = [{ id, day }, ...readMine().filter((m) => m.id !== id)]
    window.localStorage.setItem(MINE_KEY, JSON.stringify(next.slice(0, 30)))
  } catch {
    /* Only hides the share button on the result page. */
  }
}

export function isMine(id: string): boolean {
  return readMine().some((m) => m.id === id)
}

export function todaysMine(day: string): string | null {
  return readMine().find((m) => m.day === day)?.id ?? null
}

/** Today's date in New York, YYYY-MM-DD (the draft day). */
export function draftToday(at: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/New_York',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(at)
  const get = (type: string) => parts.find((p) => p.type === type)?.value
  return `${get('year')}-${get('month')}-${get('day')}`
}
