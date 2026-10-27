/**
 * GA4 custom events for the Daily Draft (docs/analytics.md). gtag exists only
 * in production (src/components/google-analytics.tsx); elsewhere this is a
 * no-op. Bounded categories and small numbers only: no IDs, URLs or text.
 */
export type DraftWebEvent =
  | { name: 'draft_started' }
  | { name: 'draft_submitted'; longshots: number }
  | { name: 'draft_shared'; status: 'live' | 'final'; method: 'share' | 'copy' }
  | { name: 'draft_app_click'; from: 'play' | 'result' }

export function trackDraft(event: DraftWebEvent) {
  if (typeof window === 'undefined') return
  const gtag = (window as { gtag?: (...args: unknown[]) => void }).gtag
  if (typeof gtag !== 'function') return
  const { name, ...rest } = event
  const params: Record<string, string | number> = { ...rest }
  if (name === 'draft_started' || name === 'draft_submitted')
    params.signed_in = 'no'
  try {
    gtag('event', name, params)
  } catch {
    /* Analytics never blocks play. */
  }
}
