import { radius } from '@sporty/brand'
import { useState } from 'react'
import { Alert, Modal, Pressable, ScrollView, View } from 'react-native'

import { Coins } from '@/components/coin'
import { Button } from '@/components/form'
import { TeamTile } from '@/components/team-tile'
import { Text } from '@/components/text'
import { useAuth } from '@/lib/auth'
import { useOptionalGame } from '@/lib/game'
import { useQuery, unwrap } from '@/lib/queries'
import { sendableLabel } from '@/lib/quests'
import { errorMessage, supabase } from '@/lib/supabase'
import { useTheme } from '@/theme/theme'

interface SendableShare {
  teamId: string
  ticker: string
  teamName: string
  league: string
  color: string
  secondary: string | null
  price: number
  available: number
}
interface ShareSend {
  mutual: boolean
  reason: string | null
  shares: SendableShare[]
}

/**
 * Send one gifted share a day to a player you follow each other with.
 * The server decides who qualifies and which shares count.
 */
export function SendShare({
  friendId,
  username,
}: {
  friendId: string
  username: string
}) {
  const { c } = useTheme()
  const { session } = useAuth()
  const game = useOptionalGame()
  const query = useQuery(
    `share-send:${friendId}`,
    async () =>
      (await unwrap(
        supabase.rpc('get_share_send', { p_friend: friendId })
      )) as ShareSend,
    !!session
  )
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const data = query.data
  if (!data?.mutual) return null
  if (data.reason)
    return (
      <Text variant="caption" color={c.text3} align="center">
        {data.reason}
      </Text>
    )

  const send = async (share: SendableShare) => {
    setBusy(true)
    try {
      await unwrap(
        supabase.rpc('send_gift_share', {
          p_friend: friendId,
          p_team: share.teamId,
        })
      )
      setOpen(false)
      Alert.alert('Sent', `${username} got 1 ${share.teamName} share.`)
      void query.refresh()
      void game?.refresh()
    } catch (e) {
      Alert.alert('Couldn’t send it', errorMessage(e))
    } finally {
      setBusy(false)
    }
  }
  const confirm = (share: SendableShare) =>
    Alert.alert(`Send 1 ${share.teamName} share to ${username}?`, undefined, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Send', onPress: () => void send(share) },
    ])

  return (
    <>
      <Button
        label="Send a share"
        variant="secondary"
        accessibilityHint="One share from your gifts, once a day"
        onPress={() => setOpen(true)}
      />
      <Modal
        visible={open}
        transparent
        animationType="fade"
        onRequestClose={() => setOpen(false)}
      >
        <View
          style={{
            flex: 1,
            backgroundColor: 'rgba(0,0,0,0.65)',
            justifyContent: 'center',
            padding: 24,
          }}
        >
          <View
            style={{
              backgroundColor: c.bg,
              borderRadius: 28,
              padding: 24,
              gap: 14,
              maxHeight: '80%',
            }}
          >
            <Text variant="title" weight="800">
              {`Send ${username} a share`}
            </Text>
            <Text variant="caption" color={c.text2}>
              One a day, from shares you got in gifts.
            </Text>
            <ScrollView contentContainerStyle={{ gap: 6 }}>
              {data.shares.map((s) => (
                <Pressable
                  key={s.teamId}
                  accessibilityRole="button"
                  accessibilityLabel={`${s.teamName}, ${sendableLabel(s.available)}`}
                  disabled={busy}
                  onPress={() => confirm(s)}
                  style={({ pressed }) => ({
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 12,
                    padding: 12,
                    borderRadius: radius.card,
                    backgroundColor: c.surface,
                    opacity: pressed || busy ? 0.6 : 1,
                  })}
                >
                  <TeamTile
                    ticker={s.ticker}
                    color={s.color}
                    secondary={s.secondary}
                    league={s.league}
                    size={36}
                  />
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text variant="label" weight="700" numberOfLines={1}>
                      {s.teamName}
                    </Text>
                    <Text variant="caption" color={c.text2}>
                      {sendableLabel(s.available)}
                    </Text>
                  </View>
                  <Coins value={s.price} variant="label" />
                </Pressable>
              ))}
            </ScrollView>
            <Button
              label="Close"
              variant="plain"
              onPress={() => setOpen(false)}
            />
          </View>
        </View>
      </Modal>
    </>
  )
}
