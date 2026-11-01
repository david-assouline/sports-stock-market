import { router, type Href } from 'expo-router'
import { useCallback } from 'react'

import { trackEvent } from '@/lib/analytics'
import type { SignupTrigger } from '@/lib/analytics-events'
import { useAuth } from '@/lib/auth'

import { savePendingReturn } from './pending-return-storage'
export { takePendingReturn } from './pending-return-storage'

/**
 * Returns a gate for account-only actions. Signed-in players pass straight
 * through; guests are sent to sign-in and brought back to `returnTo` after.
 * `trigger` says which action asked, for the sign-up funnel.
 */
export function useRequireAccount(trigger: SignupTrigger) {
  const { session } = useAuth()
  const signedIn = !!session
  return useCallback(
    (returnTo: Href, mode: 'create' | 'sign-in' = 'create') => {
      if (signedIn) return true
      void trackEvent({ name: 'signup_prompted', trigger })
      void savePendingReturn(returnTo).then(() => {
        router.push({ pathname: '/sign-in', params: { mode } })
      })
      return false
    },
    [signedIn, trigger]
  )
}
