import { router, useLocalSearchParams } from 'expo-router'
import { useState } from 'react'
import { Alert, Pressable, Share, View } from 'react-native'

import { Button, TextField } from '@/components/form'
import { GroupMemberRow } from '@/components/group-member-row'
import { Text } from '@/components/text'
import { BackHeader, Screen, Segmented, StateNote } from '@/components/ui'
import { trackEvent } from '@/lib/analytics'
import {
  GROUP_MEMBER_LIMIT,
  groupInviteMessage,
  leaveGroup,
  rankMembers,
  removeGroupMember,
  renameGroup,
  useGroup,
  type Standing,
} from '@/lib/groups'
import { errorMessage } from '@/lib/supabase'
import { useTheme } from '@/theme/theme'

const STANDINGS: Record<string, Standing> = {
  'Since joining': 'since',
  'This week': 'week',
}

/** A private group: its members ranked by % change, and its invite. */
export default function GroupScreen() {
  const { c } = useTheme()
  const { id } = useLocalSearchParams<{ id: string }>()
  const group = useGroup(id ?? '')
  const [label, setLabel] = useState<keyof typeof STANDINGS>('Since joining')
  const [editing, setEditing] = useState(false)
  const [name, setName] = useState('')
  const [error, setError] = useState<string | null>(null)
  const g = group.data
  const standing = STANDINGS[label] ?? 'since'

  const share = () => {
    if (!g) return
    void trackEvent({ name: 'group_shared' })
    void Share.share({ message: groupInviteMessage(g.name, g.code) })
  }
  const saveName = async () => {
    if (!g) return
    setError(null)
    try {
      await renameGroup(g.id, name)
      setEditing(false)
      void group.refresh()
    } catch (e) {
      setError(errorMessage(e))
    }
  }
  const confirmLeave = () => {
    if (!g) return
    Alert.alert(
      `Leave ${g.name}?`,
      g.isOwner && g.members.length > 1
        ? 'The member who joined first after you becomes the owner.'
        : 'You can join again with the invite link.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Leave',
          style: 'destructive',
          onPress: () =>
            void leaveGroup(g.id)
              .then(() => router.back())
              .catch((e: unknown) =>
                Alert.alert('Could not leave', errorMessage(e))
              ),
        },
      ]
    )
  }
  const confirmRemove = (userId: string, username: string) => {
    if (!g) return
    Alert.alert(
      `Remove ${username}?`,
      'They can rejoin with the invite link.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Remove',
          style: 'destructive',
          onPress: () =>
            void removeGroupMember(g.id, userId)
              .then(() => group.refresh())
              .catch((e: unknown) =>
                Alert.alert('Could not remove', errorMessage(e))
              ),
        },
      ]
    )
  }

  return (
    <Screen refreshing={group.refreshing} onRefresh={group.refresh}>
      <BackHeader
        right={
          g?.isOwner ? (
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                setEditing((on) => !on)
                setName(g.name)
                setError(null)
              }}
              style={{ minHeight: 44, justifyContent: 'center' }}
            >
              <Text variant="label" weight="700">
                {editing ? 'Done' : 'Edit'}
              </Text>
            </Pressable>
          ) : undefined
        }
      />
      <StateNote
        loading={group.loading}
        error={group.error}
        onRetry={() => void group.refresh()}
        retrying={group.refreshing}
        stale={group.data !== undefined}
      />
      {g ? (
        <>
          <View style={{ gap: 4 }}>
            <Text variant="title" weight="800" accessibilityRole="header">
              {g.name}
            </Text>
            <Text variant="caption" color={c.text3}>
              {g.members.length} of {GROUP_MEMBER_LIMIT} members · Group code{' '}
              {g.code}
            </Text>
          </View>

          {editing ? (
            <View
              style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 8 }}
            >
              <TextField
                value={name}
                onChangeText={setName}
                maxLength={30}
                accessibilityLabel="Group name"
                error={error ?? undefined}
                style={{ flex: 1 }}
              />
              <Button label="Save" onPress={() => void saveName()} />
            </View>
          ) : null}

          <Segmented
            options={Object.keys(STANDINGS) as (keyof typeof STANDINGS)[]}
            value={label}
            onChange={setLabel}
          />
          <Text variant="caption" color={c.text3}>
            {standing === 'since'
              ? 'Each member’s portfolio change since they joined the group.'
              : 'Portfolio change since Monday, the same as Ranks.'}
          </Text>

          <View style={{ gap: 2 }}>
            {rankMembers(g.members, standing).map(
              ({ member: m, rank, gain }) => (
                <GroupMemberRow
                  key={m.userId}
                  member={m}
                  rank={rank}
                  gain={gain}
                  onRemove={
                    editing && !m.isMe
                      ? () => confirmRemove(m.userId, m.username)
                      : undefined
                  }
                />
              )
            )}
          </View>

          {g.members.length < GROUP_MEMBER_LIMIT ? (
            <Button label="Invite to the group" onPress={share} />
          ) : null}
          <Pressable
            accessibilityRole="button"
            onPress={confirmLeave}
            style={{
              minHeight: 48,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Text variant="label" weight="700" color={c.text2}>
              Leave group
            </Text>
          </Pressable>
        </>
      ) : null}
    </Screen>
  )
}
