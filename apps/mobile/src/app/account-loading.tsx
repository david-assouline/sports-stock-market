import { Alert, Pressable } from 'react-native'
import { Screen, StateNote } from '@/components/ui'
import { Text } from '@/components/text'
import { signOut, useAuth } from '@/lib/auth'
import { useTheme } from '@/theme/theme'
export default function AccountLoadingScreen() {
  const { c } = useTheme()
  const { profileError, refreshProfile } = useAuth()
  return (
    <Screen>
      <StateNote loading={!profileError} error={profileError} />
      {profileError ? (
        <>
          <Pressable
            accessibilityRole="button"
            onPress={refreshProfile}
            style={{
              minHeight: 52,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: c.surface,
              borderRadius: 16,
            }}
          >
            <Text variant="label">Try again</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              void signOut().catch((error: unknown) => {
                Alert.alert(
                  'Could not sign out',
                  error instanceof Error ? error.message : 'Try again.'
                )
              })
            }}
            style={{
              minHeight: 48,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Text variant="label">Sign out</Text>
          </Pressable>
        </>
      ) : null}
    </Screen>
  )
}
