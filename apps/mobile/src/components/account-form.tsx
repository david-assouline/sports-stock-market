import { radius } from '@sporty/brand'
import { router } from 'expo-router'
import { useState } from 'react'
import { ActivityIndicator, Pressable, TextInput, View } from 'react-native'
import { Text } from '@/components/text'
import { Avatar, BackHeader, Screen } from '@/components/ui'
import { Coins } from '@/components/coin'
import {
  FavoriteTeamPicker,
  FavoriteTeamSummary,
} from '@/components/favorite-team-picker'
import {
  AVATARS,
  saveAccountProfile,
  saveFavoriteTeam,
  usernameSchema,
  validatedValue,
  type AccountProfile,
  type AvatarKey,
} from '@/lib/account'
import { signOut, useAuth } from '@/lib/auth'
import { useMarket } from '@/lib/queries'
import { errorMessage } from '@/lib/supabase'
import { trackEvent } from '@/lib/analytics'
import { sansFamily } from '@/theme/fonts'
import { useTheme } from '@/theme/theme'

type Step = 'profile' | 'team'

export function AccountForm({
  profile,
  onboarding = false,
}: {
  profile: AccountProfile
  onboarding?: boolean
}) {
  const { c, mode } = useTheme()
  const { acceptProfile } = useAuth()
  const market = useMarket()
  const [username, setUsername] = useState(onboarding ? '' : profile.username)
  const [avatar, setAvatar] = useState<AvatarKey>(profile.avatar_key)
  const [favoriteId, setFavoriteId] = useState<string | null>(
    profile.favorite_team_id
  )
  // Onboarding asks for My team on its own, skippable step.
  const [step, setStep] = useState<Step>('profile')
  // Edit profile keeps the long team list folded until asked for.
  const [picking, setPicking] = useState(false)
  // What the server holds, so a retry after a failed save diffs correctly.
  const [savedFavoriteId, setSavedFavoriteId] = useState(
    profile.favorite_team_id
  )
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const favorite = favoriteId
    ? (market.data?.find((t) => t.id === favoriteId) ?? null)
    : null

  const save = async (teamId: string | null) => {
    if (busy) return
    setBusy(true)
    setError(null)
    try {
      // Favorite first: saving the account finishes onboarding and navigates.
      if (teamId !== savedFavoriteId) {
        await saveFavoriteTeam(teamId)
        setSavedFavoriteId(teamId)
      }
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
  const next = () => {
    try {
      validatedValue(usernameSchema, username)
      setError(null)
      setStep('team')
    } catch (e) {
      setError(errorMessage(e))
    }
  }

  const errorNote = error ? (
    <Text variant="caption" color={c.loss}>
      {error}
    </Text>
  ) : null

  if (onboarding && step === 'team')
    return (
      <Screen>
        <Text variant="overline" color={c.text3}>
          Step 2 of 2 · Optional
        </Text>
        <Text variant="title">Pick your team</Text>
        <Text variant="body" color={c.text2}>
          The team you root for becomes My team. You can change it any time in
          Edit profile.
        </Text>
        <FavoriteTeamPicker
          market={market}
          value={favoriteId}
          onChange={(t) => setFavoriteId(t.id === favoriteId ? null : t.id)}
          disabled={busy}
        />
        {errorNote}
        <PrimaryButton
          label="Start playing"
          disabled={busy || !favoriteId}
          busy={busy}
          onPress={() => void save(favoriteId)}
        />
        <SecondaryButton
          label="Skip for now"
          disabled={busy}
          onPress={() => void save(null)}
        />
        <SecondaryButton
          label="Back"
          disabled={busy}
          onPress={() => {
            setError(null)
            setStep('profile')
          }}
        />
      </Screen>
    )

  return (
    <Screen>
      {!onboarding ? <BackHeader /> : null}
      {onboarding ? (
        <Text variant="overline" color={c.text3}>
          Step 1 of 2
        </Text>
      ) : null}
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
      <Text variant="overline" color={c.text3}>
        Username
      </Text>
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
          borderRadius: radius.button,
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
      <Text variant="overline" color={c.text3}>
        Avatar
      </Text>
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
              borderRadius: radius.pill,
              borderWidth: 2,
              borderColor: avatar === key ? c.text : 'transparent',
            }}
          >
            <Avatar name={username || '?'} avatarKey={key} size={48} />
          </Pressable>
        ))}
      </View>
      {!onboarding ? (
        <>
          <Text variant="overline" color={c.text3}>
            My team
          </Text>
          {favoriteId && !favorite && market.loading ? (
            <ActivityIndicator color={c.text3} />
          ) : (
            <FavoriteTeamSummary team={favorite} />
          )}
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <SecondaryButton
              label={
                picking ? 'Done' : favoriteId ? 'Change team' : 'Pick a team'
              }
              disabled={busy}
              onPress={() => setPicking((p) => !p)}
              tinted
            />
            {favoriteId ? (
              <SecondaryButton
                label="Clear"
                disabled={busy}
                onPress={() => setFavoriteId(null)}
                tinted
              />
            ) : null}
          </View>
          {picking ? (
            <FavoriteTeamPicker
              market={market}
              value={favoriteId}
              onChange={(t) => {
                setFavoriteId(t.id)
                setPicking(false)
              }}
              disabled={busy}
            />
          ) : null}
        </>
      ) : null}
      {errorNote}
      <PrimaryButton
        label={onboarding ? 'Next' : 'Save profile'}
        disabled={busy || !username.trim()}
        busy={busy}
        onPress={onboarding ? next : () => void save(favoriteId)}
      />
      {onboarding ? (
        <SecondaryButton
          label="Sign out"
          disabled={busy}
          onPress={() => {
            void signOut().catch((e) => setError(errorMessage(e)))
          }}
        />
      ) : null}
    </Screen>
  )
}

/** Ink primary button (brand rule: primary buttons are ink, never green). */
function PrimaryButton({
  label,
  disabled,
  busy,
  onPress,
}: {
  label: string
  disabled: boolean
  busy: boolean
  onPress: () => void
}) {
  const { c } = useTheme()
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled, busy }}
      disabled={disabled}
      onPress={onPress}
      style={{
        minHeight: 54,
        paddingHorizontal: 16,
        borderRadius: radius.button,
        backgroundColor: c.ink,
        opacity: disabled ? 0.5 : 1,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      {busy ? (
        <ActivityIndicator color={c.onInk} />
      ) : (
        <Text variant="label" color={c.onInk} numberOfLines={1}>
          {label}
        </Text>
      )}
    </Pressable>
  )
}

function SecondaryButton({
  label,
  disabled,
  onPress,
  tinted = false,
}: {
  label: string
  disabled: boolean
  onPress: () => void
  /** Surface-tinted pill instead of a bare text button. */
  tinted?: boolean
}) {
  const { c } = useTheme()
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={{
        minHeight: tinted ? 44 : 48,
        paddingHorizontal: tinted ? 16 : 0,
        borderRadius: radius.pill,
        backgroundColor: tinted ? c.surface : 'transparent',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Text variant="label" color={tinted ? c.text : c.text2}>
        {label}
      </Text>
    </Pressable>
  )
}
