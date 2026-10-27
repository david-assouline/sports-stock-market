'use server'

import { redirect } from 'next/navigation'

import { unsubscribeFromLink } from '@/lib/email/unsubscribe'

// Reachable by direct POST like any Server Action; the signed token is the
// authorization, checked inside unsubscribeFromLink.
export async function confirmUnsubscribe(formData: FormData) {
  const u = formData.get('u')
  const t = formData.get('t')
  const outcome = await unsubscribeFromLink({ u, t })
  if (outcome === 'unsubscribed') redirect('/unsubscribe?done=1')

  const params = new URLSearchParams({ status: outcome })
  if (typeof u === 'string') params.set('u', u)
  if (typeof t === 'string') params.set('t', t)
  redirect(`/unsubscribe?${params.toString()}`)
}
