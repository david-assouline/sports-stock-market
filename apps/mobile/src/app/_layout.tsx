import { useFonts } from 'expo-font'
import * as Linking from 'expo-linking'
import { Stack, usePathname } from 'expo-router'
import * as SplashScreen from 'expo-splash-screen'
import { StatusBar } from 'expo-status-bar'
import { requestMetaTracking } from '@/lib/meta'
import { initializeTikTok } from '@/lib/tiktok'
import { useEffect, useRef } from 'react'
import { Alert } from 'react-native'
import { GestureHandlerRootView } from 'react-native-gesture-handler'

import { AuthProvider, useAuth } from '@/lib/auth'
import { GameProvider, useGame } from '@/lib/game'
import { usePushNotifications } from '@/lib/notifications'
import {
  initializeAnalytics,
  setSignupWeek,
  trackEvent,
  trackScreen,
} from '@/lib/analytics'
import { markGuestSeen } from '@/lib/guest-origin'
import { reportInstallReferrer } from '@/lib/install-referrer'
import { analyticsScreen } from '@/lib/analytics-screen'
import {
  initializeCrashReporting,
  setCrashScreen,
  setCrashUser,
} from '@/lib/crash-reporting'
import { parseGroupLink, parseInviteLink } from '@/lib/invite-links'
import { setPendingGroup, useJoinPendingGroup } from '@/lib/groups'
import {
  redeemReferralCode,
  setPendingInvite,
  usePendingInvite,
} from '@/lib/social'
import { fontAssets } from '@/theme/fonts'
import { useCosmeticsSync } from '@/lib/cosmetics-sync'
import { ThemeProvider, useTheme } from '@/theme/theme'

export { CrashRecovery as ErrorBoundary } from '@/components/crash-recovery'

SplashScreen.preventAutoHideAsync()

// Screens a signed-out player passes through on the way to an account.
const GUEST_EXEMPT = /^\/(sign-in|forgot-password|reset-password|auth|i\/)/

function Root() {
  const { c, mode } = useTheme()
  const pathname = usePathname()
  const { session, loading, recovering, profile, profileError } = useAuth()
  const screen =
    loading || (session && !profile) || (!session && pathname === '/')
      ? null
      : analyticsScreen(pathname)
  useEffect(() => {
    if (screen) void trackScreen(screen)
    void setCrashScreen(pathname)
  }, [screen, pathname])
  // Looking around signed out (past the sign-in screens) marks this install as
  // a guest, so first_trade can tell those players from straight sign-ups.
  useEffect(() => {
    if (screen && !session && !GUEST_EXEMPT.test(pathname)) void markGuestSeen()
  }, [screen, session, pathname])
  const url = Linking.useLinkingURL()
  const pendingInvite = usePendingInvite()
  const attemptedInvite = useRef<string | null>(null)
  const userId = session?.user.id
  const { refresh: refreshGame } = useGame()
  useEffect(() => {
    // Opaque Supabase user ID only, so a crash can be matched to an account.
    void setCrashUser(userId ?? null)
  }, [userId])

  useEffect(() => {
    if (!url) return
    const code = parseInviteLink(url)
    if (code) setPendingInvite(code)
    const group = parseGroupLink(url)
    if (group) setPendingGroup(group)
  }, [url])

  useEffect(() => {
    if (!userId || !pendingInvite || recovering || !profile?.onboarded_at)
      return
    const attempt = `${userId}:${pendingInvite}`
    if (attemptedInvite.current === attempt) return
    attemptedInvite.current = attempt
    void redeemReferralCode(pendingInvite)
      .then((result) => {
        void trackEvent({
          name: 'invite_redeemed',
          source: 'link',
          status: result.status === 'COMPLETED' ? 'completed' : 'pending',
        })
        setPendingInvite(null)
        // The friend's invite gift is granted with the code; show it now.
        void refreshGame()
      })
      .catch((error: unknown) => {
        const message =
          error instanceof Error
            ? error.message
            : 'Try again from Invite friends.'
        if (/already used/i.test(message)) setPendingInvite(null)
        else Alert.alert('Invite code could not be applied', message)
      })
  }, [pendingInvite, userId, recovering, profile?.onboarded_at, refreshGame])

  const onboarded = !!profile?.onboarded_at
  usePushNotifications(!!session && !recovering && onboarded)
  // Undefined while the account loads, so a Midnight theme isn't reset.
  useCosmeticsSync(
    loading || (!!session && !profile && !profileError)
      ? undefined
      : session && onboarded
        ? session.user.id
        : null
  )
  useJoinPendingGroup(userId, !recovering && onboarded, pathname)
  useEffect(() => {
    if (userId && onboarded) void reportInstallReferrer(userId)
  }, [userId, onboarded])
  const createdAt = session?.user.created_at
  useEffect(() => {
    if (!loading) void setSignupWeek(createdAt)
  }, [loading, createdAt])
  useEffect(() => {
    // Meta ads attribution on iOS: ask for tracking only once the player has
    // finished onboarding (new or existing), never on a cold first launch.
    if (session && !recovering && onboarded) void requestMetaTracking()
  }, [session, recovering, onboarded])
  const accountPending = !!session && !recovering && !profile && !profileError
  useEffect(() => {
    if (!loading && !accountPending) SplashScreen.hideAsync()
  }, [loading, accountPending])

  if (loading || accountPending) return null

  return (
    <>
      <StatusBar style={mode === 'dark' ? 'light' : 'dark'} />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: c.bg },
        }}
      >
        {/* The market is open to guests so new players can look around first. */}
        <Stack.Protected guard={!session || (!recovering && onboarded)}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="team/[id]" />
          <Stack.Screen name="gameday" />
          <Stack.Screen name="playoffs/[sport]" />
          <Stack.Screen
            name="trade"
            options={{
              presentation: 'formSheet',
              sheetAllowedDetents: [0.8],
              sheetCornerRadius: 28,
              sheetGrabberVisible: true,
              contentStyle: { backgroundColor: c.bg },
            }}
          />
          <Stack.Screen name="draft" />
          <Stack.Screen
            name="first-team"
            options={{
              presentation: 'formSheet',
              sheetAllowedDetents: [0.9],
              sheetCornerRadius: 28,
              sheetGrabberVisible: true,
              contentStyle: { backgroundColor: c.bg },
            }}
          />
        </Stack.Protected>
        <Stack.Protected guard={!!session && !recovering && onboarded}>
          <Stack.Screen name="activity" />
          <Stack.Screen name="market-activity" />
          <Stack.Screen name="recap" />
          <Stack.Screen name="wrapped/[id]" />
          <Stack.Screen name="groups/[id]" />
          <Stack.Screen
            name="groups/new"
            options={{
              presentation: 'formSheet',
              sheetAllowedDetents: [0.8],
              sheetCornerRadius: 28,
              sheetGrabberVisible: true,
              contentStyle: { backgroundColor: c.bg },
            }}
          />
          <Stack.Screen name="achievements" />
          <Stack.Screen name="album" />
          <Stack.Screen name="edit-profile" />
          <Stack.Screen name="feedback" />
          <Stack.Screen name="players/[id]" />
          <Stack.Screen name="players/search" />
          <Stack.Screen name="players/invite" />
          <Stack.Screen name="players/report" />
        </Stack.Protected>
        <Stack.Protected guard={!!session && recovering}>
          <Stack.Screen name="reset-password" />
        </Stack.Protected>
        <Stack.Protected guard={!!session && !recovering && !profile}>
          <Stack.Screen name="account-loading" />
        </Stack.Protected>
        <Stack.Protected
          guard={!!session && !recovering && !!profile && !profile.onboarded_at}
        >
          <Stack.Screen name="onboarding" />
        </Stack.Protected>
        <Stack.Protected guard={!session}>
          <Stack.Screen name="sign-in" />
          <Stack.Screen name="forgot-password" />
        </Stack.Protected>
        <Stack.Screen name="i/[code]" />
        <Stack.Screen name="auth/callback" />
      </Stack>
    </>
  )
}

export default function RootLayout() {
  useEffect(() => {
    void initializeAnalytics()
    void initializeCrashReporting()
    // TikTok ads attribution: logs the install and app opens (Android only,
    // and only once its IDs are configured).
    if (!__DEV__) void initializeTikTok()
  }, [])
  const [fontsLoaded, fontError] = useFonts(fontAssets)
  if (!fontsLoaded && !fontError) return null

  return (
    <ThemeProvider>
      <ThemedApp />
    </ThemeProvider>
  )
}

function ThemedApp() {
  const { c } = useTheme()
  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: c.bg }}>
      <AuthProvider>
        <GameProvider>
          <Root />
        </GameProvider>
      </AuthProvider>
    </GestureHandlerRootView>
  )
}
