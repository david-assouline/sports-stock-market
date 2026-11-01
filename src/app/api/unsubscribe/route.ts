import { type NextRequest, NextResponse } from 'next/server'

import { unsubscribeAny } from '@/lib/email/unsubscribe'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/**
 * RFC 8058 one-click unsubscribe, the target of the List-Unsubscribe header.
 * Mail providers POST here; GET is not handled so link scanners that prefetch
 * URLs can't unsubscribe anyone. People use the /unsubscribe page instead.
 */
export async function POST(request: NextRequest) {
  const params = request.nextUrl.searchParams
  // ?u= turns off a player's marketing email; ?i= stops invite emails to the
  // address one invite went to.
  const outcome = await unsubscribeAny({
    u: params.get('u') ?? undefined,
    i: params.get('i') ?? undefined,
    t: params.get('t') ?? undefined,
  })
  if (outcome === 'invalid')
    return NextResponse.json({ error: 'Invalid link' }, { status: 400 })
  if (outcome === 'error')
    return NextResponse.json({ error: 'Try again later' }, { status: 500 })
  return NextResponse.json({ unsubscribed: true })
}
