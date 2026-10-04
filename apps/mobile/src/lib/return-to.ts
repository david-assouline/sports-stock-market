import { router, type Href } from 'expo-router'
import { useCallback } from 'react'

import { useAuth } from '@/lib/auth'

// Where a guest was when they hit something that needs an account. Signing in
// remounts the navigator (the root layout renders nothing while the profile
// loads), so the stack cannot carry this; the tabs layout replays it once the
// new account is ready.
let pendingReturn: Href | null = null

export function takePendingReturn(): Href | null {
  const href = pendingReturn
  pendingReturn = null
  return href
}

/**
 * Returns a gate for account-only actions. Signed-in players pass straight
 * through; guests are sent to sign-in and brought back to `returnTo` after.
 */
export function useRequireAccount() {
  const { session } = useAuth()
  const signedIn = !!session
  return useCallback(
    (returnTo: Href, mode: 'create' | 'sign-in' = 'create') => {
      if (signedIn) return true
      pendingReturn = returnTo
      router.push({ pathname: '/sign-in', params: { mode } })
      return false
    },
    [signedIn]
  )
}
