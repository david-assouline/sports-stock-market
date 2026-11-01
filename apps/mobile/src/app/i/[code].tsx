import { router, useLocalSearchParams } from 'expo-router'
import { useEffect } from 'react'
import { useAuth } from '@/lib/auth'
import { setPendingGroup } from '@/lib/groups'
import { setPendingInvite } from '@/lib/social'
import { parseGroupLink, parseInviteLink } from '@/lib/invite-links'
import { BackHeader, Screen, StateNote } from '@/components/ui'

/** /i/CODE: 6 characters is a friend's invite, 8 is a group to join. */
export default function InviteLinkScreen() {
  const { code } = useLocalSearchParams<{ code: string }>()
  const { session, loading } = useAuth()
  const link = `sportystocks://i/${encodeURIComponent(code ?? '')}`
  const invite = parseInviteLink(link)
  const group = parseGroupLink(link)
  useEffect(() => {
    if (loading) return
    if (invite) {
      setPendingInvite(invite)
      router.replace(session ? '/players/invite' : '/sign-in')
    } else if (group) {
      // Signed in: the layout joins it and opens the group. Otherwise it waits
      // for the new account.
      setPendingGroup(group)
      if (!session) router.replace('/sign-in')
    }
  }, [invite, group, loading, session])
  const valid = !!invite || !!group
  return (
    <Screen>
      <BackHeader />
      <StateNote
        loading={valid}
        error={valid ? undefined : 'That invite code is not valid.'}
      />
    </Screen>
  )
}
