import { sportName } from '@sporty/brand'
import { useState } from 'react'
import { Alert, View } from 'react-native'

import { FavoriteTeamPicker } from '@/components/favorite-team-picker'
import { FriendStreaks } from '@/components/friend-streaks'
import { PlayerHeader, playerMeta, TeamChip } from '@/components/player-header'
import { saveFavoriteTeam } from '@/lib/account'
import { trackEvent } from '@/lib/analytics'
import { useAuth } from '@/lib/auth'
import { useFavoriteTeam } from '@/lib/favorite-team'
import { useGame } from '@/lib/game'
import { useMarket } from '@/lib/queries'
import { useMyPlayerProfile } from '@/lib/social'
import { errorMessage } from '@/lib/supabase'

/**
 * Your own Profile tab header: the same team header others see on your
 * public profile, plus a team chip that opens the picker right here.
 */
export function ProfileHeader() {
  const { profile, acceptProfile, session } = useAuth()
  const team = useFavoriteTeam()
  const market = useMarket()
  const game = useGame()
  const me = useMyPlayerProfile().data
  const [picking, setPicking] = useState(false)
  const [saving, setSaving] = useState(false)

  const pick = async (teamId: string) => {
    if (saving) return
    if (teamId === profile?.favorite_team_id) {
      setPicking(false)
      return
    }
    setSaving(true)
    try {
      const saved = await saveFavoriteTeam(teamId)
      acceptProfile(saved)
      setPicking(false)
      const chosen = market.data?.find((t) => t.id === teamId)
      if (chosen)
        void trackEvent({
          name: 'my_team_set',
          ticker: chosen.ticker,
          sport: sportName(chosen.league),
          source: 'profile',
        })
      // Picks up the one-time My team reward so its celebration shows.
      void game.refresh()
    } catch (e) {
      Alert.alert('Couldn’t save your team', errorMessage(e))
    } finally {
      setSaving(false)
    }
  }

  return (
    <View style={{ gap: 16 }}>
      <PlayerHeader
        userId={session?.user.id}
        name={profile?.username ?? ' '}
        avatarKey={profile?.avatar_key}
        meta={playerMeta(me?.joinedAt, me?.rank)}
        team={team}
        chip={
          <TeamChip
            team={team}
            label="Pick your team"
            open={picking}
            onPress={() => setPicking((open) => !open)}
          />
        }
      />
      {picking ? (
        <FavoriteTeamPicker
          market={market}
          value={profile?.favorite_team_id ?? null}
          onChange={(t) => void pick(t.id)}
          disabled={saving}
        />
      ) : null}
      <FriendStreaks userId={session?.user.id} isMe />
    </View>
  )
}
