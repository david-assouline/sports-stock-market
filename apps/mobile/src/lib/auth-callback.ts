import type { Session, SupabaseClient } from '@supabase/supabase-js'
import { parseAuthLink } from './auth-links'

/**
 * Native callback and browser return may deliver the same one-use code.
 * onComplete runs once per link that signs in, however many times the link
 * is delivered.
 */
export function createAuthLinkCompleter(
  auth: SupabaseClient['auth'],
  onComplete?: (result: { session: Session; recovery: boolean }) => void
) {
  let callbackCache: {
    url: string
    promise: Promise<{ session: Session; recovery: boolean }>
  } | null = null
  function complete(url: string) {
    if (callbackCache?.url === url) return callbackCache.promise
    const promise = (async () => {
      const link = parseAuthLink(url)
      const result = await exchange(link)
      onComplete?.(result)
      return result
    })()
    callbackCache = { url, promise }
    return promise
  }

  async function exchange(link: ReturnType<typeof parseAuthLink>) {
    if (link.kind === 'code') {
      const { data, error } = await auth.exchangeCodeForSession(
        link.code,
        link.flowId ? { flowId: link.flowId } : undefined
      )
      if (error)
        throw new Error(
          'This link expired or was opened on a different device. Request a new link from this app.'
        )
      if (!data.session) throw new Error('Sign-in could not be completed.')
      return {
        session: data.session,
        recovery: 'redirectType' in data && data.redirectType === 'recovery',
      }
    }
    const { data, error } =
      link.kind === 'otp'
        ? await auth.verifyOtp({
            token_hash: link.tokenHash,
            type: link.type,
          })
        : await auth.setSession({
            access_token: link.accessToken,
            refresh_token: link.refreshToken,
          })
    if (error || !data.session)
      throw new Error('This link expired. Request a new link from this app.')
    return {
      session: data.session,
      recovery: link.kind === 'otp' ? link.type === 'recovery' : link.recovery,
    }
  }

  return {
    complete,
    clear: () => {
      callbackCache = null
    },
  }
}
