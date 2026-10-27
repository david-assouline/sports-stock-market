import { type NextRequest, NextResponse } from 'next/server'

import { unsubscribeFromLink } from '@/lib/email/unsubscribe'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/**
 * RFC 8058 one-click unsubscribe, the target of the List-Unsubscribe header.
 * Mail providers POST here; GET is not handled so link scanners that prefetch
 * URLs can't unsubscribe anyone. People use the /unsubscribe page instead.
 */
export async function POST(request: NextRequest) {
  const params = request.nextUrl.searchParams
  const outcome = await unsubscribeFromLink({
    u: params.get('u') ?? undefined,
    t: params.get('t') ?? undefined,
  })
  if (outcome === 'invalid')
    return NextResponse.json({ error: 'Invalid link' }, { status: 400 })
  if (outcome === 'error')
    return NextResponse.json({ error: 'Try again later' }, { status: 500 })
  return NextResponse.json({ unsubscribed: true })
}
