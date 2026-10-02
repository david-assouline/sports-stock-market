import { useState } from 'react'
import { ActivityIndicator, Pressable, TextInput } from 'react-native'
import { Text } from '@/components/text'
import { BackHeader, Screen } from '@/components/ui'
import { requestPasswordReset } from '@/lib/auth'
import { errorMessage } from '@/lib/supabase'
import { sansFamily } from '@/theme/fonts'
import { useTheme } from '@/theme/theme'
export default function ForgotPasswordScreen() {
  const { c, mode } = useTheme()
  const [email, setEmail] = useState('')
  const [busy, setBusy] = useState(false)
  const [sent, setSent] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const send = async () => {
    if (busy) return
    setBusy(true)
    setError(null)
    try {
      await requestPasswordReset(email)
      setSent(true)
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setBusy(false)
    }
  }
  return (
    <Screen>
      <BackHeader />
      <Text variant="title">Reset your password</Text>
      <Text variant="body" color={c.text2}>
        {sent
          ? 'If an account uses that email, a reset link is on its way. Open it on this device.'
          : 'Enter your email and we’ll send you a reset link.'}
      </Text>
      <TextInput
        keyboardAppearance={mode}
        selectionColor={c.text}
        value={email}
        onChangeText={setEmail}
        editable={!busy && !sent}
        autoCapitalize="none"
        autoComplete="email"
        keyboardType="email-address"
        accessibilityLabel="Account email"
        placeholder="Email"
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
      {error ? (
        <Text variant="caption" color={c.loss}>
          {error}
        </Text>
      ) : null}
      {!sent ? (
        <Pressable
          accessibilityRole="button"
          disabled={busy || !email.trim()}
          onPress={send}
          style={{
            height: 54,
            borderRadius: 16,
            backgroundColor: c.ink,
            alignItems: 'center',
            justifyContent: 'center',
            opacity: busy || !email.trim() ? 0.5 : 1,
          }}
        >
          {busy ? (
            <ActivityIndicator color={c.onInk} />
          ) : (
            <Text variant="label" color={c.onInk}>
              Send reset link
            </Text>
          )}
        </Pressable>
      ) : null}
    </Screen>
  )
}
