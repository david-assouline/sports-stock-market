import { formatCoins, radius, STARTING_BALANCE } from '@sporty/brand'
import * as AppleAuthentication from 'expo-apple-authentication'
import Constants, { ExecutionEnvironment } from 'expo-constants'
import { router, useLocalSearchParams } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import * as WebBrowser from 'expo-web-browser'
import { useEffect, useState } from 'react'
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  TextInput,
  View,
} from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { GoogleButton } from '@/components/google-button'
import { Logo } from '@/components/logo'
import { TeamMarquee } from '@/components/team-marquee'
import { Text } from '@/components/text'
import { Segmented } from '@/components/ui'
import {
  API_URL,
  signInWithApple,
  signInWithEmail,
  signInWithGoogle,
  signUpWithEmail,
  resendConfirmation,
} from '@/lib/auth'
import { useMarket } from '@/lib/queries'
import { errorMessage } from '@/lib/supabase'
import {
  normalizeInviteCode,
  setPendingInvite,
  usePendingInvite,
} from '@/lib/social'
import { sansFamily } from '@/theme/fonts'
import { useTheme } from '@/theme/theme'

const MODES = ['Sign in', 'Create account'] as const

// Use our own bundle entitlement and token audience in development/store builds.
const APPLE_AVAILABLE =
  Platform.OS === 'ios' &&
  Constants.executionEnvironment !== ExecutionEnvironment.StoreClient

export default function SignInScreen() {
  const { c, mode: colorMode } = useTheme()
  const insets = useSafeAreaInsets()
  const market = useMarket()
  // Graphite in light mode like the store art; a raised surface in dark mode.
  const heroBg = colorMode === 'light' ? '#0C0E14' : c.surface
  // Guests arrive here from an account-only action, usually to sign up.
  const params = useLocalSearchParams<{ mode?: string }>()
  const [mode, setMode] = useState<(typeof MODES)[number]>(
    params.mode === 'create' ? 'Create account' : 'Sign in'
  )
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const pendingInvite = usePendingInvite()
  const [typedInvite, setTypedInvite] = useState<string | null>(null)
  const inviteCode = typedInvite ?? pendingInvite ?? ''
  const [appleAvailable, setAppleAvailable] = useState(false)
  const [confirmationEmail, setConfirmationEmail] = useState<string | null>(
    null
  )
  useEffect(() => {
    let active = true
    if (APPLE_AVAILABLE)
      void AppleAuthentication.isAvailableAsync()
        .then((available) => {
          if (active) setAppleAvailable(available)
        })
        .catch(() => {})
    return () => {
      active = false
    }
  }, [])
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<{
    tone: 'error' | 'info'
    text: string
  } | null>(null)

  const run = async (fn: () => Promise<unknown>) => {
    if (busy) return
    setBusy(true)
    setMessage(null)
    try {
      await fn()
    } catch (e) {
      const text = errorMessage(e)
      if (!/cancel/i.test(text)) setMessage({ tone: 'error', text })
    } finally {
      setBusy(false)
    }
  }

  // Apple and Google can create a new account too, so a typed invite code must
  // be saved before them as well as before email sign-up.
  const keepInvite = () => {
    const code = normalizeInviteCode(inviteCode)
    if (inviteCode && code.length !== 6) {
      throw new Error('Enter the 6-character invite code.')
    }
    if (code) setPendingInvite(code)
  }

  const submit = () =>
    run(async () => {
      if (mode === 'Sign in') {
        await signInWithEmail(email, password)
      } else {
        const code = normalizeInviteCode(inviteCode)
        if (inviteCode && code.length !== 6) {
          throw new Error('Enter the 6-character invite code.')
        }
        setPendingInvite(code || null)
        const { needsConfirmation } = await signUpWithEmail(email, password)
        if (needsConfirmation) {
          setConfirmationEmail(email.trim())
          setMessage({
            tone: 'info',
            text: 'Check your email and open the confirmation link on this device.',
          })
        }
      }
    })

  const input = {
    height: 52,
    borderRadius: 14,
    backgroundColor: c.surface,
    paddingHorizontal: 16,
    fontFamily: sansFamily('400'),
    fontSize: 16,
    color: c.text,
  } as const

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: c.bg }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <StatusBar style="light" />
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}
      >
        <View
          style={{
            backgroundColor: heroBg,
            paddingTop: insets.top + 8,
            paddingHorizontal: 22,
            paddingBottom: 24,
            gap: 18,
            borderBottomLeftRadius: radius.sheet,
            borderBottomRightRadius: radius.sheet,
            overflow: 'hidden',
          }}
        >
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}
          >
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Back to the market"
              onPress={() =>
                router.canGoBack() ? router.back() : router.replace('/market')
              }
              hitSlop={8}
              style={{
                minHeight: 44,
                alignSelf: 'flex-start',
                justifyContent: 'center',
              }}
            >
              <Text variant="label" weight="600" color="#FFFFFFB3">
                ‹ Back
              </Text>
            </Pressable>
            <Logo size={32} />
          </View>
          <View style={{ gap: 8 }}>
            <Text
              variant="display"
              color="#FFFFFF"
              style={{ fontSize: 44, lineHeight: 46 }}
            >
              {mode === 'Sign in' ? 'Welcome back.' : 'Own your team.'}
            </Text>
            <Text variant="body" color="#FFFFFFCC">
              {mode === 'Sign in' ? 'Your teams kept playing. ' : 'Start with '}
              {mode === 'Sign in' ? null : (
                <Text variant="body" weight="700" color="#FFFFFF">
                  {formatCoins(STARTING_BALANCE)} Sporty Coins{' '}
                </Text>
              )}
              {mode === 'Sign in'
                ? 'See how they moved.'
                : 'of play money. No real money, ever.'}
            </Text>
          </View>
          <TeamMarquee teams={market.data} />
        </View>

        <View style={{ padding: 22, gap: 14 }}>
          {appleAvailable ? (
            <AppleAuthentication.AppleAuthenticationButton
              buttonType={
                AppleAuthentication.AppleAuthenticationButtonType.CONTINUE
              }
              buttonStyle={
                colorMode === 'dark'
                  ? AppleAuthentication.AppleAuthenticationButtonStyle.WHITE
                  : AppleAuthentication.AppleAuthenticationButtonStyle.BLACK
              }
              cornerRadius={radius.button}
              style={{ height: 52 }}
              onPress={() =>
                run(async () => {
                  keepInvite()
                  await signInWithApple()
                })
              }
            />
          ) : null}
          <GoogleButton
            height={52}
            borderRadius={radius.button}
            disabled={busy}
            onPress={() =>
              run(async () => {
                keepInvite()
                await signInWithGoogle()
              })
            }
          />

          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <View style={{ flex: 1, height: 1, backgroundColor: c.line }} />
            <Text variant="caption" color={c.text3}>
              or use email
            </Text>
            <View style={{ flex: 1, height: 1, backgroundColor: c.line }} />
          </View>

          <Segmented options={MODES} value={mode} onChange={setMode} />
          <TextInput
            keyboardAppearance={colorMode}
            selectionColor={c.text}
            value={email}
            onChangeText={setEmail}
            placeholder="Email"
            placeholderTextColor={c.text3}
            autoCapitalize="none"
            autoComplete="email"
            keyboardType="email-address"
            textContentType="emailAddress"
            accessibilityLabel="Email"
            style={input}
          />
          <TextInput
            keyboardAppearance={colorMode}
            selectionColor={c.text}
            value={password}
            onChangeText={setPassword}
            placeholder="Password"
            placeholderTextColor={c.text3}
            secureTextEntry
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete={
              mode === 'Sign in' ? 'current-password' : 'new-password'
            }
            textContentType={mode === 'Sign in' ? 'password' : 'newPassword'}
            accessibilityLabel="Password"
            accessibilityHint={
              mode === 'Create account'
                ? 'Use at least 8 characters.'
                : undefined
            }
            style={input}
            onSubmitEditing={submit}
          />
          {mode === 'Create account' ? (
            <Text
              variant="caption"
              accessibilityLiveRegion="polite"
              color={
                password.length > 0 && password.length < 8 ? c.loss : c.text2
              }
            >
              {password.length === 0
                ? 'Use at least 8 characters.'
                : password.length < 8
                  ? `Add ${8 - password.length} more ${8 - password.length === 1 ? 'character' : 'characters'} (8 minimum).`
                  : 'Minimum password length met.'}
            </Text>
          ) : null}
          {mode === 'Create account' ? (
            <TextInput
              keyboardAppearance={colorMode}
              selectionColor={c.text}
              value={inviteCode}
              onChangeText={(value) =>
                setTypedInvite(normalizeInviteCode(value))
              }
              placeholder="Invite code (optional)"
              placeholderTextColor={c.text3}
              autoCapitalize="characters"
              autoCorrect={false}
              maxLength={6}
              accessibilityLabel="Invite code, optional"
              style={input}
              onSubmitEditing={submit}
            />
          ) : null}

          {mode === 'Sign in' ? (
            <Pressable
              accessibilityRole="button"
              disabled={busy}
              onPress={() => router.push('/forgot-password')}
              style={{ minHeight: 44, justifyContent: 'center' }}
            >
              <Text variant="label">Forgot password?</Text>
            </Pressable>
          ) : null}
          {confirmationEmail ? (
            <Pressable
              accessibilityRole="button"
              disabled={busy}
              onPress={() =>
                run(async () => {
                  await resendConfirmation(confirmationEmail)
                  setMessage({
                    tone: 'info',
                    text: 'Confirmation email sent. Open it on this device.',
                  })
                })
              }
              style={{ minHeight: 44, justifyContent: 'center' }}
            >
              <Text variant="label">Resend confirmation email</Text>
            </Pressable>
          ) : null}

          {message ? (
            <Text
              variant="caption"
              color={message.tone === 'error' ? c.loss : c.text2}
            >
              {message.text}
            </Text>
          ) : null}

          <Pressable
            accessibilityRole="button"
            disabled={
              busy ||
              !email ||
              password.length < (mode === 'Create account' ? 8 : 1)
            }
            onPress={submit}
            style={{
              height: 56,
              borderRadius: radius.button,
              backgroundColor: c.ink,
              opacity:
                busy ||
                !email ||
                password.length < (mode === 'Create account' ? 8 : 1)
                  ? 0.5
                  : 1,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            {busy ? (
              <ActivityIndicator color={c.onInk} />
            ) : (
              <Text variant="label" weight="700" color={c.onInk}>
                {mode}
              </Text>
            )}
          </Pressable>

          <Text
            variant="caption"
            color={c.text3}
            style={{ textAlign: 'center' }}
          >
            By continuing, you agree to the{' '}
            <Text
              variant="caption"
              color={c.text2}
              accessibilityRole="link"
              onPress={() =>
                void WebBrowser.openBrowserAsync(`${API_URL}/terms`)
              }
              style={{ textDecorationLine: 'underline' }}
            >
              Terms
            </Text>{' '}
            and{' '}
            <Text
              variant="caption"
              color={c.text2}
              accessibilityRole="link"
              onPress={() =>
                void WebBrowser.openBrowserAsync(`${API_URL}/privacy`)
              }
              style={{ textDecorationLine: 'underline' }}
            >
              Privacy Policy
            </Text>
            . Abusive players and offensive usernames are not tolerated.
          </Text>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  )
}
