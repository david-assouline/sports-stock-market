import * as Linking from 'expo-linking'
import { router } from 'expo-router'
import { useEffect, useState } from 'react'
import { Pressable } from 'react-native'
import { Text } from '@/components/text'
import { Screen, StateNote } from '@/components/ui'
import { completeAuthLink, useAuth } from '@/lib/auth'
import {
  authDestination,
  completedAuthDestination,
} from '@/lib/auth-navigation'
import { useTheme } from '@/theme/theme'

export default function AuthCallbackScreen() {
  const url = Linking.useLinkingURL()
  const { beginRecovery, session, recovering, profile } = useAuth()
  const destination = authDestination({
    signedIn: !!session,
    recovering,
    onboarded: profile ? !!profile.onboarded_at : null,
  })
  const { c } = useTheme()
  const [result, setResult] = useState<
    | { url: string; userId: string; recovery: boolean; error?: never }
    | { url: string; error: string; userId?: never; recovery?: never }
    | null
  >(null)
  const currentResult = result?.url === url ? result : null
  const error = currentResult?.error ?? null
  useEffect(() => {
    if (!url) return
    let active = true
    completeAuthLink(url)
      .then(async ({ session, recovery }) => {
        if (recovery) await beginRecovery(session.user.id)
        if (active) setResult({ url, userId: session.user.id, recovery })
      })
      .catch((e: unknown) => {
        if (active)
          setResult({
            url,
            error:
              e instanceof Error ? e.message : 'This link could not be opened.',
          })
      })
    return () => {
      active = false
    }
  }, [url, beginRecovery])
  const completedDestination = currentResult?.userId
    ? completedAuthDestination({
        completedUserId: currentResult.userId,
        sessionUserId: session?.user.id,
        recovery: currentResult.recovery,
        recovering,
        onboarded: profile ? !!profile.onboarded_at : null,
      })
    : null
  useEffect(() => {
    if (completedDestination) router.replace(completedDestination)
  }, [completedDestination])
  return (
    <Screen>
      <Text variant="title">
        {error ? 'Link unavailable' : 'Finishing sign-in…'}
      </Text>
      <StateNote loading={!error} error={error} />
      {error ? (
        <Pressable
          accessibilityRole="button"
          onPress={() => router.replace(destination)}
          style={{
            minHeight: 52,
            borderRadius: 16,
            backgroundColor: c.surface,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Text variant="label">
            {session ? 'Back to the app' : 'Go to sign in'}
          </Text>
        </Pressable>
      ) : null}
    </Screen>
  )
}
