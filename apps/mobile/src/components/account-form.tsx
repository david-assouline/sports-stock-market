import { radius, sportName } from '@sporty/brand'
import { router } from 'expo-router'
import { useState } from 'react'
import { ActivityIndicator, Pressable, View } from 'react-native'
import { Button, TextField } from '@/components/form'
import { Text } from '@/components/text'
import { Avatar, BackHeader, Screen } from '@/components/ui'
import { Coins } from '@/components/coin'
import {
  FavoriteTeamPicker,
  FavoriteTeamSummary,
} from '@/components/favorite-team-picker'
import {
  AVATAR_LABELS,
  AVATARS,
  knownAvatar,
  saveAccountProfile,
  saveFavoriteTeam,
  type AccountProfile,
  type AvatarKey,
} from '@/lib/account'
import { signOut, useAuth } from '@/lib/auth'
import { useGame } from '@/lib/game'
import { useMarket } from '@/lib/queries'
import { errorMessage } from '@/lib/supabase'
import { trackEvent } from '@/lib/analytics'
import { authMethod } from '@/lib/analytics-events'
import { useTheme } from '@/theme/theme'

const USERNAME = /^[A-Za-z0-9_.-]{3,20}$/

export function AccountForm({
  profile,
  onboarding = false,
}: {
  profile: AccountProfile
  onboarding?: boolean
}) {
  const { c } = useTheme()
  const { acceptProfile, session } = useAuth()
  const { welcome } = useGame()
  const market = useMarket()
  const [username, setUsername] = useState(onboarding ? '' : profile.username)
  const [avatar, setAvatar] = useState<AvatarKey>(
    knownAvatar(profile.avatar_key)
  )
  const [favoriteId, setFavoriteId] = useState<string | null>(
    profile.favorite_team_id
  )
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

  const handle = username.trim()
  const usernameError = !handle
    ? null
    : handle.includes('@')
      ? 'Usernames can’t contain @. Pick a name, not your email.'
      : /[^A-Za-z0-9_.-]/.test(handle)
        ? 'Use only letters, numbers, dots, underscores or hyphens.'
        : null
  const usernameReady = USERNAME.test(handle)

  const save = async (teamId: string | null) => {
    if (busy) return
    if (onboarding)
      void trackEvent({ name: 'onboarding_save', outcome: 'started' })
    setBusy(true)
    setError(null)
    try {
      // Favorite first: saving the account finishes onboarding and navigates.
      if (teamId !== savedFavoriteId) {
        await saveFavoriteTeam(teamId)
        setSavedFavoriteId(teamId)
        const team = teamId
          ? market.data?.find((t) => t.id === teamId)
          : undefined
        if (team)
          void trackEvent({
            name: 'my_team_set',
            ticker: team.ticker,
            sport: sportName(team.league),
            source: onboarding ? 'onboarding' : 'profile',
          })
      }
      const saved = await saveAccountProfile(username, avatar)
      if (onboarding) welcome()
      acceptProfile(saved)
      if (onboarding) {
        void trackEvent({
          name: 'sign_up',
          method: authMethod(session?.user.app_metadata.provider),
        })
        void trackEvent({ name: 'onboarding_complete', withTeam: !!teamId })
      }
      if (!onboarding) router.back()
    } catch (e) {
      if (onboarding)
        void trackEvent({ name: 'onboarding_save', outcome: 'error' })
      setError(errorMessage(e))
    } finally {
      setBusy(false)
    }
  }
  const errorNote = error ? (
    <Text variant="caption" color={c.loss}>
      {error}
    </Text>
  ) : null

  return (
    <Screen>
      {!onboarding ? <BackHeader /> : null}
      {onboarding ? (
        <Text variant="overline" color={c.text3}>
          One last step
        </Text>
      ) : null}
      <Text variant="title">
        {onboarding ? 'Choose your username.' : 'Edit profile'}
      </Text>
      {onboarding ? (
        <View style={{ gap: 6 }}>
          <Text variant="body" color={c.text2}>
            Choose a public username to start playing. You can personalize your
            avatar and favorite team later in Profile.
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
      <TextField
        label="Username"
        value={username}
        onChangeText={setUsername}
        editable={!busy}
        autoCapitalize="none"
        autoCorrect={false}
        spellCheck={false}
        autoComplete="username-new"
        textContentType="username"
        maxLength={20}
        accessibilityLabel="Public username"
        placeholder="Choose a username"
        error={usernameError}
        hint="3–20 letters, numbers, dots, underscores or hyphens. Visible to everyone."
        returnKeyType="done"
        onSubmitEditing={() => {
          if (!usernameReady || busy) return
          void save(favoriteId)
        }}
      />
      {!onboarding ? (
        <>
          <Text variant="overline" color={c.text3}>
            Avatar
          </Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
            {(Object.keys(AVATARS) as AvatarKey[]).map((key) => (
              <Pressable
                key={key}
                accessibilityRole="button"
                accessibilityLabel={`Avatar: ${AVATAR_LABELS[key]}`}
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
        </>
      ) : null}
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
            <Button
              variant="secondary"
              label={
                picking ? 'Done' : favoriteId ? 'Change team' : 'Pick a team'
              }
              disabled={busy}
              onPress={() => setPicking((p) => !p)}
            />
            {favoriteId ? (
              <Button
                variant="secondary"
                label="Clear"
                disabled={busy}
                onPress={() => setFavoriteId(null)}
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
      <Button
        label={onboarding ? 'Start playing' : 'Save profile'}
        disabled={!usernameReady}
        busy={busy}
        onPress={() => void save(favoriteId)}
      />
      {onboarding ? (
        <Button
          variant="plain"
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
