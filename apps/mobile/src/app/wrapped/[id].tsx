import { useLocalSearchParams } from 'expo-router'
import { useEffect } from 'react'

import { BackHeader, Screen, StateNote } from '@/components/ui'
import { WrappedView } from '@/components/wrapped-view'
import { trackEvent } from '@/lib/analytics'
import { useSeasonWrapped } from '@/lib/wrapped'

/** A finished season in one screen, opened from the payout push. */
export default function WrappedScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const wrapped = useSeasonWrapped(id ?? '')
  useEffect(() => {
    trackEvent({ name: 'wrapped_viewed' })
  }, [])
  return (
    <Screen refreshing={wrapped.refreshing} onRefresh={wrapped.refresh}>
      <BackHeader title="Your season" />
      <StateNote
        loading={wrapped.loading}
        error={wrapped.error}
        onRetry={() => void wrapped.refresh()}
        retrying={wrapped.refreshing}
        stale={wrapped.data !== undefined}
        empty={
          wrapped.data === null
            ? 'You had no teams in this season. Your next one starts with your first pick.'
            : undefined
        }
      />
      {wrapped.data ? <WrappedView w={wrapped.data} /> : null}
    </Screen>
  )
}
