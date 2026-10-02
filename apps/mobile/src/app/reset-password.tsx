import { useState } from 'react'
import { ActivityIndicator, Alert, Pressable, TextInput } from 'react-native'
import { Text } from '@/components/text'
import { Screen } from '@/components/ui'
import { signOut, updateRecoveredPassword } from '@/lib/auth'
import { errorMessage } from '@/lib/supabase'
import { sansFamily } from '@/theme/fonts'
import { useTheme } from '@/theme/theme'
export default function ResetPasswordScreen() {
  const { c, mode } = useTheme()
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const save = async () => {
    if (busy) return
    if (password !== confirm) {
      setError('The passwords don’t match.')
      return
    }
    setBusy(true)
    setError(null)
    try {
      await updateRecoveredPassword(password)
      Alert.alert('Password saved', 'Sign in with your new password.')
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setBusy(false)
    }
  }
  return (
    <Screen>
      <Text variant="title">Choose a new password</Text>
      <Text variant="body" color={c.text2}>
        Use at least 8 characters. After saving, sign in with your new password.
      </Text>
      {[
        { label: 'New password', value: password, set: setPassword },
        { label: 'Confirm password', value: confirm, set: setConfirm },
      ].map((field) => (
        <TextInput
          keyboardAppearance={mode}
          selectionColor={c.text}
          key={field.label}
          value={field.value}
          onChangeText={field.set}
          editable={!busy}
          secureTextEntry
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="new-password"
          textContentType="newPassword"
          accessibilityLabel={field.label}
          placeholder={field.label}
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
      ))}
      {error ? (
        <Text variant="caption" color={c.loss}>
          {error}
        </Text>
      ) : null}
      <Pressable
        accessibilityRole="button"
        disabled={busy || password.length < 8 || !confirm}
        onPress={save}
        style={{
          height: 54,
          borderRadius: 16,
          backgroundColor: c.ink,
          alignItems: 'center',
          justifyContent: 'center',
          opacity: busy || password.length < 8 || !confirm ? 0.5 : 1,
        }}
      >
        {busy ? (
          <ActivityIndicator color={c.onInk} />
        ) : (
          <Text variant="label" color={c.onInk}>
            Save password
          </Text>
        )}
      </Pressable>
      <Pressable
        accessibilityRole="button"
        disabled={busy}
        onPress={() => {
          void signOut().catch((e) => setError(errorMessage(e)))
        }}
        style={{
          minHeight: 48,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Text variant="label">Cancel and sign out</Text>
      </Pressable>
    </Screen>
  )
}
