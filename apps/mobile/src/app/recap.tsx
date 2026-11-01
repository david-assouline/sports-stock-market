import { useEffect } from 'react'

import { RecapView } from '@/components/recap-view'
import { BackHeader, Screen, StateNote } from '@/components/ui'
import { trackEvent } from '@/lib/analytics'
import { useWeeklyRecap } from '@/lib/recap'

/** Last week in one screen, with a card to share it. */
export default function RecapScreen() {
  const recap = useWeeklyRecap()
  useEffect(() => {
    trackEvent({ name: 'recap_viewed' })
  }, [])

  return (
    <Screen refreshing={recap.refreshing} onRefresh={recap.refresh}>
      <BackHeader title="Your week" />
      <StateNote
        loading={recap.loading}
        error={recap.error}
        onRetry={() => void recap.refresh()}
        retrying={recap.refreshing}
        stale={recap.data !== undefined}
        empty={
          recap.data === null
            ? 'Your first recap arrives the Monday after your first full week.'
            : undefined
        }
      />
      {recap.data ? <RecapView r={recap.data} /> : null}
    </Screen>
  )
}
