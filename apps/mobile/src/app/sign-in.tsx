import { formatCoins, radius, STARTING_BALANCE } from '@sporty/brand'
import * as AppleAuthentication from 'expo-apple-authentication'
import Constants, { ExecutionEnvironment } from 'expo-constants'
import { useState } from 'react'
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

import { Logo } from '@/components/logo'
import { Text } from '@/components/text'
import { Segmented } from '@/components/ui'
import {
  signInWithApple,
  signInWithEmail,
  signInWithGoogle,
  signUpWithEmail,
} from '@/lib/auth'
import { errorMessage } from '@/lib/supabase'
import {
  normalizeInviteCode,
  setPendingInvite,
  usePendingInvite,
} from '@/lib/social'
import { sansFamily } from '@/theme/fonts'
import { useTheme } from '@/theme/theme'

const MODES = ['Sign in', 'Create account'] as const

// Expo Go lacks the native Apple module; it works in development and store builds.
const APPLE_AVAILABLE =
  Platform.OS === 'ios' &&
  Constants.executionEnvironment !== ExecutionEnvironment.StoreClient

export default function SignInScreen() {
  const { c, mode: colorMode } = useTheme()
  const insets = useSafeAreaInsets()
  const [mode, setMode] = useState<(typeof MODES)[number]>('Sign in')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const pendingInvite = usePendingInvite()
  const [typedInvite, setTypedInvite] = useState<string | null>(null)
  const inviteCode = typedInvite ?? pendingInvite ?? ''
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<{
    tone: 'error' | 'info'
    text: string
  } | null>(null)

  const run = async (fn: () => Promise<unknown>) => {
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
        if (needsConfirmation)
          setMessage({
            tone: 'info',
            text: 'Check your email to confirm your account, then sign in.',
          })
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
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{
          paddingTop: insets.top + 48,
          paddingBottom: insets.bottom + 24,
          paddingHorizontal: 22,
          gap: 18,
        }}
      >
        <Logo size={48} />
        <View style={{ gap: 8 }}>
          <Text variant="display" style={{ fontSize: 48, lineHeight: 50 }}>
            Own your team.
          </Text>
          <Text variant="body" color={c.text2}>
            Start with{' '}
            <Text variant="body" weight="700">
              {formatCoins(STARTING_BALANCE)} Sporty Coins
            </Text>{' '}
            of play money. No real money, ever.
          </Text>
        </View>

        {APPLE_AVAILABLE ? (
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
            onPress={() => run(signInWithApple)}
          />
        ) : null}
        <Pressable
          accessibilityRole="button"
          onPress={() => run(signInWithGoogle)}
          style={{
            height: 52,
            borderRadius: radius.button,
            backgroundColor: c.surface,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Text variant="label" weight="700">
            Continue with Google
          </Text>
        </Pressable>

        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <View style={{ flex: 1, height: 1, backgroundColor: c.line }} />
          <Text variant="caption" color={c.text3}>
            or use email
          </Text>
          <View style={{ flex: 1, height: 1, backgroundColor: c.line }} />
        </View>

        <Segmented options={MODES} value={mode} onChange={setMode} />
        <TextInput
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
          value={password}
          onChangeText={setPassword}
          placeholder="Password"
          placeholderTextColor={c.text3}
          secureTextEntry
          autoComplete={
            mode === 'Sign in' ? 'current-password' : 'new-password'
          }
          textContentType={mode === 'Sign in' ? 'password' : 'newPassword'}
          accessibilityLabel="Password"
          style={input}
          onSubmitEditing={submit}
        />
        {mode === 'Create account' ? (
          <TextInput
            value={inviteCode}
            onChangeText={(value) => setTypedInvite(normalizeInviteCode(value))}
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
          disabled={busy || !email || password.length < 6}
          onPress={submit}
          style={{
            height: 56,
            borderRadius: radius.button,
            backgroundColor: c.ink,
            opacity: busy || !email || password.length < 6 ? 0.5 : 1,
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
      </ScrollView>
    </KeyboardAvoidingView>
  )
}
