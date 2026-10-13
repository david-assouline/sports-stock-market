import { router, type Href } from 'expo-router'
import { useCallback } from 'react'

import { useAuth } from '@/lib/auth'

import { savePendingReturn } from './pending-return-storage'
export { takePendingReturn } from './pending-return-storage'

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
      void savePendingReturn(returnTo).then(() => {
        router.push({ pathname: '/sign-in', params: { mode } })
      })
      return false
    },
    [signedIn]
  )
}
