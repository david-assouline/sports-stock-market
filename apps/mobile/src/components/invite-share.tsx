import { radius } from '@sporty/brand'
import { useState } from 'react'
import { Alert, Modal, Pressable, ScrollView, View } from 'react-native'

import { Coins } from '@/components/coin'
import { Button } from '@/components/form'
import { TeamTile } from '@/components/team-tile'
import { Text } from '@/components/text'
import { useOptionalGame } from '@/lib/game'
import {
  addInviteShareLabel,
  inviteShareLine,
  inviteShareReturnLine,
  type AddableInviteShare,
  type InviteShareState,
} from '@/lib/invite-share'
import type { QueryState } from '@/lib/queries'
import { sendableLabel } from '@/lib/quests'
import { cancelInviteShare, holdInviteShare } from '@/lib/social'
import { errorMessage } from '@/lib/supabase'
import { useTheme } from '@/theme/theme'

/**
 * One gifted share held on the invite code for the next new player.
 * The server decides which shares qualify and when one comes back.
 */
export function InviteShare({
  query,
}: {
  query: QueryState<InviteShareState>
}) {
  const { c } = useTheme()
  const game = useOptionalGame()
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  // Day-level copy, so the time the screen opened is precise enough.
  const [openedAt] = useState(() => Date.now())
  const data = query.data
  if (!data) return null

  const after = () => {
    void query.refresh()
    void game?.refresh()
  }
  const add = async (share: AddableInviteShare) => {
    setBusy(true)
    try {
      await holdInviteShare(share.teamId)
      setOpen(false)
      after()
    } catch (e) {
      Alert.alert('Couldn’t add it', errorMessage(e))
    } finally {
      setBusy(false)
    }
  }
  const confirmAdd = (share: AddableInviteShare) =>
    Alert.alert(`${addInviteShareLabel(share.name)}?`, undefined, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Add', onPress: () => void add(share) },
    ])
  const takeBack = async () => {
    setBusy(true)
    try {
      await cancelInviteShare()
      after()
    } catch (e) {
      Alert.alert('Couldn’t take it back', errorMessage(e))
    } finally {
      setBusy(false)
    }
  }

  const held = data.held
  if (held)
    return (
      <View
        style={{
          borderRadius: radius.card,
          backgroundColor: c.surface,
          padding: 14,
          gap: 12,
        }}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <TeamTile
            ticker={held.ticker}
            color={held.color}
            secondary={held.secondary}
            league={held.league}
            size={40}
          />
          <View style={{ flex: 1, gap: 2 }}>
            <Text variant="label" weight="700">
              {inviteShareLine(held.name)}
            </Text>
            <Text variant="caption" color={c.text2}>
              {inviteShareReturnLine(held.expiresAt, openedAt)}
            </Text>
          </View>
          <Coins value={held.price} variant="label" />
        </View>
        <Button
          label="Take it back"
          variant="plain"
          onPress={() => void takeBack()}
          busy={busy}
        />
      </View>
    )

  if (!data.shares.length) return null
  return (
    <>
      <Button
        label="Add a share to your invite"
        variant="secondary"
        accessibilityHint="The next new player who joins with your code gets it"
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
              Add a share to your invite
            </Text>
            <Text variant="caption" color={c.text2}>
              The next new player gets it. Back to you after 14 days.
            </Text>
            <ScrollView contentContainerStyle={{ gap: 6 }}>
              {data.shares.map((s) => (
                <Pressable
                  key={s.teamId}
                  accessibilityRole="button"
                  accessibilityLabel={`${addInviteShareLabel(s.name)}, ${sendableLabel(s.available)}`}
                  disabled={busy}
                  onPress={() => confirmAdd(s)}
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
