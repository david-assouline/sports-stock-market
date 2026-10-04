import { radius } from '@sporty/brand'
import { router } from 'expo-router'
import { useState } from 'react'
import { View } from 'react-native'

import { Button, TextField } from '@/components/form'
import { Text } from '@/components/text'
import { BackHeader, Screen } from '@/components/ui'
import { requestPasswordReset } from '@/lib/auth'
import { errorMessage } from '@/lib/supabase'
import { useTheme } from '@/theme/theme'

export default function ForgotPasswordScreen() {
  const { c } = useTheme()
  const [email, setEmail] = useState('')
  const [busy, setBusy] = useState(false)
  const [sentTo, setSentTo] = useState<string | null>(null)
  const [resent, setResent] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const send = async (to: string) => {
    if (busy) return
    setBusy(true)
    setError(null)
    try {
      await requestPasswordReset(to)
      setResent(sentTo !== null)
      setSentTo(to.trim())
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setBusy(false)
    }
  }

  const backToSignIn = () =>
    router.canGoBack() ? router.back() : router.replace('/sign-in')

  const errorNote = error ? (
    <Text variant="body" color={c.loss} accessibilityLiveRegion="polite">
      {error}
    </Text>
  ) : null

  return (
    <Screen>
      <BackHeader />
      <Text variant="title">Reset your password</Text>
      {sentTo ? (
        <View
          style={{
            borderRadius: radius.card,
            backgroundColor: c.surface,
            padding: 18,
            gap: 12,
          }}
        >
          <Text variant="headline">Check your email</Text>
          <Text variant="body" color={c.text2} accessibilityLiveRegion="polite">
            {resent ? 'Sent again. ' : ''}If an account uses{' '}
            <Text variant="body" weight="700">
              {sentTo}
            </Text>
            , a reset link is on its way. Open it on this device.
          </Text>
          {errorNote}
          <Button label="Back to sign in" onPress={backToSignIn} />
          <Button
            label="Resend link"
            variant="secondary"
            busy={busy}
            onPress={() => void send(sentTo)}
          />
        </View>
      ) : (
        <>
          <Text variant="body" color={c.text2}>
            Enter your email and we’ll send you a reset link.
          </Text>
          <TextField
            value={email}
            onChangeText={setEmail}
            editable={!busy}
            placeholder="Email"
            accessibilityLabel="Account email"
            autoCapitalize="none"
            autoCorrect={false}
            spellCheck={false}
            autoComplete="email"
            keyboardType="email-address"
            textContentType="emailAddress"
            returnKeyType="send"
            onSubmitEditing={() => {
              if (email.trim()) void send(email)
            }}
          />
          {errorNote}
          <Button
            label="Send reset link"
            busy={busy}
            disabled={!email.trim()}
            onPress={() => void send(email)}
          />
        </>
      )}
    </Screen>
  )
}
