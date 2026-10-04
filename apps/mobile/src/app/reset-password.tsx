import { radius } from '@sporty/brand'
import { useRef, useState } from 'react'
import { TextInput, View } from 'react-native'

import {
  Button,
  MIN_PASSWORD,
  PasswordField,
  passwordLengthHint,
} from '@/components/form'
import { Text } from '@/components/text'
import { Screen } from '@/components/ui'
import { signOut, updateRecoveredPassword } from '@/lib/auth'
import { errorMessage } from '@/lib/supabase'
import { useTheme } from '@/theme/theme'

export default function ResetPasswordScreen() {
  const { c } = useTheme()
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [busy, setBusy] = useState(false)
  const [saved, setSaved] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const confirmRef = useRef<TextInput>(null)

  const lengthHint = passwordLengthHint(password)
  const mismatch = confirm.length > 0 && confirm !== password
  const canSave =
    !busy && password.length >= MIN_PASSWORD && confirm === password

  const save = async () => {
    if (!canSave) return
    setBusy(true)
    setError(null)
    try {
      await updateRecoveredPassword(password)
      setSaved(true)
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setBusy(false)
    }
  }

  // Signing out ends the recovery session; the router then shows sign-in.
  const leave = async () => {
    if (busy) return
    setBusy(true)
    setError(null)
    try {
      await signOut()
    } catch (e) {
      setError(errorMessage(e))
      setBusy(false)
    }
  }

  const errorNote = error ? (
    <Text variant="body" color={c.loss} accessibilityLiveRegion="polite">
      {error}
    </Text>
  ) : null

  if (saved)
    return (
      <Screen>
        <Text variant="title">Choose a new password</Text>
        <View
          accessibilityLiveRegion="polite"
          style={{
            borderRadius: radius.card,
            backgroundColor: c.surface,
            padding: 18,
            gap: 12,
          }}
        >
          <Text variant="headline">Password saved</Text>
          <Text variant="body" color={c.text2}>
            Sign in with your new password to get back to your teams.
          </Text>
          {errorNote}
          <Button
            label="Continue to sign in"
            busy={busy}
            onPress={() => void leave()}
          />
        </View>
      </Screen>
    )

  return (
    <Screen>
      <Text variant="title">Choose a new password</Text>
      <Text variant="body" color={c.text2}>
        After saving, sign in with your new password.
      </Text>
      <PasswordField
        label="New password"
        value={password}
        onChangeText={setPassword}
        editable={!busy}
        autoComplete="new-password"
        textContentType="newPassword"
        hint={lengthHint.text}
        error={lengthHint.short ? lengthHint.text : null}
        returnKeyType="next"
        submitBehavior="submit"
        onSubmitEditing={() => confirmRef.current?.focus()}
      />
      <PasswordField
        ref={confirmRef}
        label="Confirm password"
        value={confirm}
        onChangeText={setConfirm}
        editable={!busy}
        autoComplete="new-password"
        textContentType="newPassword"
        error={mismatch ? 'The passwords don’t match.' : null}
        hint={
          confirm.length > 0 && !mismatch && !lengthHint.short
            ? 'Passwords match.'
            : null
        }
        returnKeyType="done"
        onSubmitEditing={() => void save()}
      />
      {errorNote}
      <Button
        label="Save password"
        busy={busy}
        disabled={!canSave}
        onPress={() => void save()}
      />
      <Button
        label="Cancel and sign out"
        variant="plain"
        disabled={busy}
        onPress={() => void leave()}
      />
    </Screen>
  )
}
