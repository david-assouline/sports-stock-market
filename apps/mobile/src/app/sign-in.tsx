import { formatCoins, palette, radius, STARTING_BALANCE } from '@sporty/brand'
import * as AppleAuthentication from 'expo-apple-authentication'
import Constants, { ExecutionEnvironment } from 'expo-constants'
import { router, useLocalSearchParams } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import * as WebBrowser from 'expo-web-browser'
import { useEffect, useRef, useState } from 'react'
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  TextInput,
  View,
} from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import {
  Button,
  MIN_PASSWORD,
  PasswordField,
  passwordLengthHint,
  TextField,
} from '@/components/form'
import { GoogleButton } from '@/components/google-button'
import { Logo } from '@/components/logo'
import { TeamMarquee } from '@/components/team-marquee'
import { Text } from '@/components/text'
import {
  API_URL,
  signInWithApple,
  signInWithEmail,
  signInWithGoogle,
  signUpWithEmail,
  resendConfirmation,
} from '@/lib/auth'
import { trackEvent } from '@/lib/analytics'
import { useMarket } from '@/lib/queries'
import { errorMessage } from '@/lib/supabase'
import {
  normalizeInviteCode,
  setPendingInvite,
  usePendingInvite,
} from '@/lib/social'
import { useTheme } from '@/theme/theme'

type Mode = 'Sign in' | 'Create account'
type Action = 'apple' | 'google' | 'email' | 'resend'

// The hero is always a dark panel, so it takes the dark palette's text colors.
const HERO = palette.dark

// Use our own bundle entitlement and token audience in development/store builds.
const APPLE_AVAILABLE =
  Platform.OS === 'ios' &&
  Constants.executionEnvironment !== ExecutionEnvironment.StoreClient

export default function SignInScreen() {
  const { c, mode: colorMode } = useTheme()
  const insets = useSafeAreaInsets()
  const market = useMarket()
  // Graphite in light mode like the store art; a raised surface in dark mode.
  const heroBg = colorMode === 'light' ? HERO.bg : c.surface
  // Guests arrive here from an account-only action, usually to sign up.
  const params = useLocalSearchParams<{ mode?: string }>()
  const [mode, setMode] = useState<Mode>(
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
  // Which action is running, so only its button shows a spinner.
  const [pending, setPending] = useState<Action | null>(null)
  const busy = pending !== null
  const [message, setMessage] = useState<{
    tone: 'error' | 'info'
    text: string
  } | null>(null)
  const passwordRef = useRef<TextInput>(null)
  const inviteRef = useRef<TextInput>(null)
  const creating = mode === 'Create account'

  const run = async (action: Action, fn: () => Promise<unknown>) => {
    if (busy) return
    if (action !== 'resend')
      void trackEvent({
        name: 'auth_started',
        method: action,
        flow: creating ? 'create' : 'sign_in',
      })
    setPending(action)
    setMessage(null)
    try {
      const result = await fn()
      if (action !== 'resend')
        void trackEvent({
          name: 'auth_result',
          method: action,
          outcome:
            result === false
              ? 'cancelled'
              : result === 'confirmation_required'
                ? 'confirmation_required'
                : 'success',
        })
    } catch (e) {
      const text = errorMessage(e)
      if (action !== 'resend')
        void trackEvent({
          name: 'auth_result',
          method: action,
          outcome: /cancel/i.test(text) ? 'cancelled' : 'error',
        })
      if (!/cancel/i.test(text)) setMessage({ tone: 'error', text })
    } finally {
      setPending(null)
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
    run('email', async () => {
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
          return 'confirmation_required'
        }
      }
    })

  const switchMode = (next: Mode) => {
    setMode(next)
    setMessage(null)
  }

  const backToSignIn = () => {
    setConfirmationEmail(null)
    setPassword('')
    setMessage(null)
    setMode('Sign in')
  }

  const lengthHint = passwordLengthHint(password)
  const canSubmit =
    !busy && !!email && password.length >= (creating ? MIN_PASSWORD : 1)

  const messageNote = message ? (
    <Text
      variant="body"
      accessibilityLiveRegion="polite"
      color={message.tone === 'error' ? c.loss : c.text2}
    >
      {message.text}
    </Text>
  ) : null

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
              <Text variant="label" weight="600" color={HERO.text2}>
                ‹ Back
              </Text>
            </Pressable>
            <Logo size={32} />
          </View>
          <View style={{ gap: 8 }}>
            <Text
              variant="display"
              color={HERO.text}
              style={{ fontSize: 44, lineHeight: 46 }}
            >
              {mode === 'Sign in' ? 'Welcome back.' : 'Own your team.'}
            </Text>
            <Text variant="body" color={HERO.text2}>
              {mode === 'Sign in' ? 'Your teams kept playing. ' : 'Start with '}
              {mode === 'Sign in' ? null : (
                <Text variant="body" weight="700" color={HERO.text}>
                  {formatCoins(STARTING_BALANCE)} Sporty Coins
                </Text>
              )}
              {mode === 'Sign in' ? 'See how they moved.' : '.'}
            </Text>
          </View>
          <TeamMarquee teams={market.data} />
        </View>

        <View style={{ padding: 22, gap: 14 }}>
          {confirmationEmail ? (
            <View
              style={{
                borderRadius: radius.card,
                backgroundColor: c.surface,
                padding: 18,
                gap: 12,
              }}
            >
              <Text variant="headline">Check your email</Text>
              <Text variant="body" color={c.text2}>
                We sent a confirmation link to{' '}
                <Text variant="body" weight="700">
                  {confirmationEmail}
                </Text>
                . Open it on this device to finish creating your account.
              </Text>
              {messageNote}
              <Button
                label="Resend email"
                variant="secondary"
                busy={pending === 'resend'}
                disabled={busy}
                onPress={() =>
                  run('resend', async () => {
                    await resendConfirmation(confirmationEmail)
                    setMessage({
                      tone: 'info',
                      text: 'Confirmation email sent. Open it on this device.',
                    })
                  })
                }
              />
              <Button
                label="Back to sign in"
                variant="plain"
                disabled={busy}
                onPress={backToSignIn}
              />
            </View>
          ) : (
            <>
              {appleAvailable ? (
                <View
                  pointerEvents={busy ? 'none' : 'auto'}
                  accessibilityState={{ disabled: busy }}
                  style={{ opacity: busy ? 0.5 : 1 }}
                >
                  <AppleAuthentication.AppleAuthenticationButton
                    buttonType={
                      AppleAuthentication.AppleAuthenticationButtonType.CONTINUE
                    }
                    buttonStyle={
                      colorMode === 'dark'
                        ? AppleAuthentication.AppleAuthenticationButtonStyle
                            .WHITE
                        : AppleAuthentication.AppleAuthenticationButtonStyle
                            .BLACK
                    }
                    cornerRadius={radius.button}
                    style={{ height: 52 }}
                    onPress={() =>
                      run('apple', async () => {
                        keepInvite()
                        await signInWithApple()
                      })
                    }
                  />
                </View>
              ) : null}
              <GoogleButton
                height={52}
                borderRadius={radius.button}
                busy={pending === 'google'}
                disabled={busy}
                onPress={() =>
                  run('google', async () => {
                    keepInvite()
                    return signInWithGoogle()
                  })
                }
              />

              <View
                style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}
              >
                <View style={{ flex: 1, height: 1, backgroundColor: c.line }} />
                <Text variant="caption" color={c.text3}>
                  or use email
                </Text>
                <View style={{ flex: 1, height: 1, backgroundColor: c.line }} />
              </View>

              <TextField
                value={email}
                onChangeText={setEmail}
                placeholder="Email"
                accessibilityLabel="Email"
                autoCapitalize="none"
                autoCorrect={false}
                spellCheck={false}
                autoComplete="email"
                keyboardType="email-address"
                textContentType="username"
                returnKeyType="next"
                submitBehavior="submit"
                onSubmitEditing={() => passwordRef.current?.focus()}
              />
              <View style={{ gap: 4 }}>
                <PasswordField
                  ref={passwordRef}
                  value={password}
                  onChangeText={setPassword}
                  placeholder="Password"
                  accessibilityLabel="Password"
                  autoComplete={creating ? 'new-password' : 'current-password'}
                  textContentType={creating ? 'newPassword' : 'password'}
                  hint={creating ? lengthHint.text : null}
                  error={creating && lengthHint.short ? lengthHint.text : null}
                  returnKeyType={creating ? 'next' : 'go'}
                  submitBehavior={creating ? 'submit' : 'blurAndSubmit'}
                  onSubmitEditing={
                    creating ? () => inviteRef.current?.focus() : submit
                  }
                />
                {!creating ? (
                  <Pressable
                    accessibilityRole="button"
                    disabled={busy}
                    onPress={() => router.push('/forgot-password')}
                    hitSlop={4}
                    style={{
                      minHeight: 44,
                      alignSelf: 'flex-end',
                      justifyContent: 'center',
                    }}
                  >
                    <Text variant="label" weight="600" color={c.text2}>
                      Forgot password?
                    </Text>
                  </Pressable>
                ) : null}
              </View>
              {creating ? (
                <TextField
                  ref={inviteRef}
                  value={inviteCode}
                  onChangeText={(value) =>
                    setTypedInvite(normalizeInviteCode(value))
                  }
                  placeholder="Invite code (optional)"
                  accessibilityLabel="Invite code, optional"
                  autoCapitalize="characters"
                  autoCorrect={false}
                  maxLength={6}
                  returnKeyType="go"
                  onSubmitEditing={submit}
                />
              ) : null}

              {messageNote}

              <Button
                label={mode}
                busy={pending === 'email'}
                disabled={!canSubmit}
                onPress={submit}
              />

              <Pressable
                accessibilityRole="button"
                accessibilityLabel={
                  creating
                    ? 'Have an account? Sign in'
                    : 'New here? Create account'
                }
                disabled={busy}
                onPress={() =>
                  switchMode(creating ? 'Sign in' : 'Create account')
                }
                style={{
                  minHeight: 44,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Text variant="label" color={c.text2}>
                  {creating ? 'Have an account? ' : 'New here? '}
                  <Text variant="label" weight="700">
                    {creating ? 'Sign in' : 'Create account'}
                  </Text>
                </Text>
              </Pressable>
            </>
          )}

          {/* Store review needs sign-up to carry the terms and the zero-tolerance line. */}
          {confirmationEmail ? null : (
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
          )}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  )
}
