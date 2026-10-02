import { router, useLocalSearchParams } from 'expo-router'
import { useEffect } from 'react'
import { useAuth } from '@/lib/auth'
import { setPendingInvite } from '@/lib/social'
import { parseInviteLink } from '@/lib/invite-links'
import { BackHeader, Screen, StateNote } from '@/components/ui'

export default function InviteLinkScreen() {
  const { code } = useLocalSearchParams<{ code: string }>()
  const { session, loading } = useAuth()
  const normalized =
    parseInviteLink(`sportystocks://i/${encodeURIComponent(code ?? '')}`) ?? ''
  useEffect(() => {
    if (loading || normalized.length !== 6) return
    setPendingInvite(normalized)
    router.replace(session ? '/players/invite' : '/sign-in')
  }, [normalized, loading, session])
  return (
    <Screen>
      <BackHeader />
      <StateNote
        loading={normalized.length === 6}
        error={
          normalized.length !== 6 ? 'That invite code is not valid.' : undefined
        }
      />
    </Screen>
  )
}
