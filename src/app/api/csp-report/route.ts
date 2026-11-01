import { type NextRequest, NextResponse } from 'next/server'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const MAX_BYTES = 16_000

type Report = Record<string, unknown>

/** Old report-uri bodies ({"csp-report": {...}}) and Reporting API batches. */
function reportsFrom(body: unknown): Report[] {
  if (Array.isArray(body))
    return body
      .map((entry) => (entry as { body?: unknown })?.body)
      .filter((r): r is Report => !!r && typeof r === 'object')
  const legacy = (body as { 'csp-report'?: unknown } | null)?.['csp-report']
  return legacy && typeof legacy === 'object' ? [legacy as Report] : []
}

const field = (report: Report, ...names: string[]) => {
  for (const name of names) {
    const value = report[name]
    if (typeof value === 'string') return value.slice(0, 200)
  }
  return ''
}

/**
 * Collects Content-Security-Policy violation reports while the policy runs in
 * report-only mode (next.config.ts). Logs one line per report for Vercel's
 * logs; stores nothing. Page URLs are logged without their query string.
 */
export async function POST(request: NextRequest) {
  const text = await request.text()
  if (text.length > MAX_BYTES) return new NextResponse(null, { status: 413 })
  let body: unknown
  try {
    body = JSON.parse(text)
  } catch {
    return new NextResponse(null, { status: 400 })
  }
  for (const report of reportsFrom(body).slice(0, 20)) {
    const page = field(report, 'document-uri', 'documentURL').split('?')[0]
    console.warn(
      '[CSP]',
      field(
        report,
        'effective-directive',
        'effectiveDirective',
        'violated-directive'
      ),
      field(report, 'blocked-uri', 'blockedURL').split('?')[0],
      'on',
      page
    )
  }
  return new NextResponse(null, { status: 204 })
}
