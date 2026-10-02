import { router } from 'expo-router'
import { useState } from 'react'
import { ActivityIndicator, Pressable, TextInput, View } from 'react-native'
import { Text } from '@/components/text'
import { Avatar, BackHeader, Screen } from '@/components/ui'
import { Coins } from '@/components/coin'
import {
  AVATARS,
  saveAccountProfile,
  type AccountProfile,
  type AvatarKey,
} from '@/lib/account'
import { signOut, useAuth } from '@/lib/auth'
import { errorMessage } from '@/lib/supabase'
import { trackEvent } from '@/lib/analytics'
import { sansFamily } from '@/theme/fonts'
import { useTheme } from '@/theme/theme'

export function AccountForm({
  profile,
  onboarding = false,
}: {
  profile: AccountProfile
  onboarding?: boolean
}) {
  const { c, mode } = useTheme()
  const { acceptProfile } = useAuth()
  const [username, setUsername] = useState(onboarding ? '' : profile.username)
  const [avatar, setAvatar] = useState<AvatarKey>(profile.avatar_key)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const save = async () => {
    if (busy) return
    setBusy(true)
    setError(null)
    try {
      const saved = await saveAccountProfile(username, avatar)
      acceptProfile(saved)
      if (onboarding) void trackEvent({ name: 'onboarding_complete' })
      if (!onboarding) router.back()
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setBusy(false)
    }
  }
  return (
    <Screen>
      {!onboarding ? <BackHeader /> : null}
      <Text variant="title">
        {onboarding ? 'Make it yours.' : 'Edit profile'}
      </Text>
      {onboarding ? (
        <View style={{ gap: 6 }}>
          <Text variant="body" color={c.text2}>
            Pick your public username and avatar.
          </Text>
          <Text variant="caption" color={c.text3}>
            Your Sporty Coins balance
          </Text>
          <Coins
            value={Number(profile.balance)}
            decimals={2}
            variant="headline"
          />
        </View>
      ) : null}
      <View style={{ alignItems: 'center' }}>
        <Avatar name={username || '?'} avatarKey={avatar} size={76} />
      </View>
      <Text variant="label">Username</Text>
      <TextInput
        keyboardAppearance={mode}
        selectionColor={c.text}
        value={username}
        onChangeText={setUsername}
        editable={!busy}
        autoCapitalize="none"
        autoCorrect={false}
        maxLength={20}
        accessibilityLabel="Public username"
        placeholder="Choose a username"
        placeholderTextColor={c.text3}
        style={{
          height: 52,
          borderRadius: 14,
          paddingHorizontal: 16,
          backgroundColor: c.surface,
          color: c.text,
          fontFamily: sansFamily('400'),
          fontSize: 16,
        }}
      />
      <Text variant="caption" color={c.text3}>
        3–20 letters, numbers, dots, underscores or hyphens. Visible to
        everyone.
      </Text>
      <Text variant="label">Avatar</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
        {(Object.keys(AVATARS) as AvatarKey[]).map((key) => (
          <Pressable
            key={key}
            accessibilityRole="button"
            accessibilityLabel={`${key} avatar`}
            accessibilityState={{ selected: key === avatar }}
            disabled={busy}
            onPress={() => setAvatar(key)}
            style={{
              padding: 6,
              borderRadius: 40,
              borderWidth: 2,
              borderColor: avatar === key ? c.coin : 'transparent',
            }}
          >
            <Avatar name={username || '?'} avatarKey={key} size={48} />
          </Pressable>
        ))}
      </View>
      {error ? (
        <Text variant="caption" color={c.loss}>
          {error}
        </Text>
      ) : null}
      <Pressable
        accessibilityRole="button"
        disabled={busy || !username.trim()}
        onPress={save}
        style={{
          height: 54,
          borderRadius: 16,
          backgroundColor: c.ink,
          opacity: busy || !username.trim() ? 0.5 : 1,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        {busy ? (
          <ActivityIndicator color={c.onInk} />
        ) : (
          <Text variant="label" color={c.onInk}>
            {onboarding ? 'Start playing' : 'Save profile'}
          </Text>
        )}
      </Pressable>
      {onboarding ? (
        <Pressable
          accessibilityRole="button"
          disabled={busy}
          onPress={() => {
            void signOut().catch((e) => setError(errorMessage(e)))
          }}
          style={{
            minHeight: 48,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Text variant="label" color={c.text2}>
            Sign out
          </Text>
        </Pressable>
      ) : null}
    </Screen>
  )
}
