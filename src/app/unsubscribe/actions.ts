'use server'

import { redirect } from 'next/navigation'

import { unsubscribeAny } from '@/lib/email/unsubscribe'

// Reachable by direct POST like any Server Action; the signed token is the
// authorization, checked inside unsubscribeAny.
export async function confirmUnsubscribe(formData: FormData) {
  const u = formData.get('u')
  const i = formData.get('i')
  const t = formData.get('t')
  const outcome = await unsubscribeAny({ u, i, t })
  if (outcome === 'unsubscribed')
    redirect(i ? '/unsubscribe?done=invite' : '/unsubscribe?done=1')

  const params = new URLSearchParams({ status: outcome })
  if (typeof u === 'string') params.set('u', u)
  if (typeof i === 'string') params.set('i', i)
  if (typeof t === 'string') params.set('t', t)
  redirect(`/unsubscribe?${params.toString()}`)
}
