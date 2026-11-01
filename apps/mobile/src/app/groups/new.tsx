import { router } from 'expo-router'
import { useState } from 'react'
import { Share, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { Button, TextField } from '@/components/form'
import { Text } from '@/components/text'
import { trackEvent } from '@/lib/analytics'
import { createGroup, groupInviteMessage, joinGroup } from '@/lib/groups'
import { errorMessage } from '@/lib/supabase'
import { useTheme } from '@/theme/theme'

/** Name a group, then share its invite. */
export default function NewGroupScreen() {
  const { c } = useTheme()
  const insets = useSafeAreaInsets()
  const [name, setName] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [code, setCode] = useState('')
  const [joinError, setJoinError] = useState<string | null>(null)
  const [created, setCreated] = useState<{
    id: string
    code: string
    name: string
  } | null>(null)

  const create = async () => {
    setBusy(true)
    setError(null)
    try {
      const group = await createGroup(name)
      void trackEvent({ name: 'group_created' })
      setCreated(group)
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setBusy(false)
    }
  }

  const join = async () => {
    setBusy(true)
    setJoinError(null)
    try {
      const group = await joinGroup(code)
      if (group.joined)
        void trackEvent({ name: 'group_joined', source: 'code' })
      router.replace({ pathname: '/groups/[id]', params: { id: group.id } })
    } catch (e) {
      setJoinError(errorMessage(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <View
      style={{
        flex: 1,
        backgroundColor: c.bg,
        paddingHorizontal: 22,
        paddingTop: 28,
        paddingBottom: insets.bottom + 16,
        gap: 16,
      }}
    >
      {created ? (
        <>
          <Text variant="title" weight="800" accessibilityRole="header">
            {created.name} is ready.
          </Text>
          <Text variant="body" color={c.text2}>
            Send the invite to your friends. Everyone is ranked by how much
            their portfolio changes after they join.
          </Text>
          <Text variant="caption" color={c.text3}>
            Group code {created.code}
          </Text>
          <View style={{ marginTop: 'auto', gap: 6 }}>
            <Button
              label="Share invite"
              onPress={() => {
                void trackEvent({ name: 'group_shared' })
                void Share.share({
                  message: groupInviteMessage(created.name, created.code),
                })
              }}
            />
            <Button
              label="Open the group"
              variant="plain"
              onPress={() =>
                router.replace({
                  pathname: '/groups/[id]',
                  params: { id: created.id },
                })
              }
            />
          </View>
        </>
      ) : (
        <>
          <Text variant="title" weight="800" accessibilityRole="header">
            New group
          </Text>
          <Text variant="body" color={c.text2}>
            A private leaderboard for you and your friends. Up to 50 people.
          </Text>
          <TextField
            label="Group name"
            value={name}
            onChangeText={(v) => {
              setName(v)
              setError(null)
            }}
            placeholder="Office pool"
            maxLength={30}
            returnKeyType="done"
            onSubmitEditing={() => void create()}
            error={error ?? undefined}
          />
          <Button
            label="Create group"
            busy={busy}
            disabled={name.trim().length < 3}
            onPress={() => void create()}
          />
          <View style={{ marginTop: 'auto', gap: 8 }}>
            <Text variant="label" weight="700">
              Have a group code?
            </Text>
            <View
              style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 8 }}
            >
              <TextField
                value={code}
                onChangeText={(v) => {
                  setCode(v.toUpperCase())
                  setJoinError(null)
                }}
                placeholder="8 characters"
                autoCapitalize="characters"
                autoCorrect={false}
                maxLength={8}
                accessibilityLabel="Group code"
                error={joinError ?? undefined}
                style={{ flex: 1 }}
              />
              <Button
                label="Join"
                variant="secondary"
                busy={busy}
                disabled={code.trim().length !== 8}
                onPress={() => void join()}
              />
            </View>
          </View>
        </>
      )}
    </View>
  )
}
