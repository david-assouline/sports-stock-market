/** Only app-owned routes, with an expiring intent and no authentication secrets. */
export type Destination =
  string | { pathname: string; params?: Record<string, unknown> }
const SIMPLE = new Set(['/ranks', '/profile'])
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
export const INTENT_TTL = 24 * 60 * 60 * 1000
export function tradeQuantity(value: unknown): number {
  const n =
    typeof value === 'string' && /^\d+$/.test(value) ? Number(value) : value
  return typeof n === 'number' && Number.isInteger(n) && n >= 1 && n <= 500
    ? n
    : 1
}
export function safeDestination(value: unknown): Destination | null {
  if (typeof value === 'string') return SIMPLE.has(value) ? value : null
  if (!value || typeof value !== 'object') return null
  const { pathname, params } = value as {
    pathname?: unknown
    params?: Record<string, unknown>
  }
  if (
    typeof pathname !== 'string' ||
    !params ||
    typeof params.id !== 'string' ||
    !UUID.test(params.id)
  )
    return null
  if (pathname === '/team/[id]' || pathname === '/players/[id]')
    return { pathname, params: { id: params.id } }
  if (pathname === '/trade' && params.side === 'buy')
    return {
      pathname,
      params: {
        id: params.id,
        side: 'buy',
        qty: String(tradeQuantity(params.qty)),
      },
    }
  return null
}
export function decodeDestination(
  raw: string | null,
  now = Date.now()
): Destination | null {
  try {
    if (!raw) return null
    const { at, destination } = JSON.parse(raw)
    if (!Number.isFinite(at) || at > now || now - at >= INTENT_TTL) return null
    return safeDestination(destination)
  } catch {
    return null
  }
}
