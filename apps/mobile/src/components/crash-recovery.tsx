import type { ErrorBoundaryProps } from 'expo-router'
import * as SplashScreen from 'expo-splash-screen'
import { StatusBar } from 'expo-status-bar'
import { useEffect } from 'react'
import { Appearance, Pressable, Text, View } from 'react-native'
import { palette } from '@sporty/brand'
import { logCrashBreadcrumb, reportRenderError } from '@/lib/crash-reporting'

/** Independent of providers/fonts so failures during startup can recover too. */
export function CrashRecovery({ error, retry }: ErrorBoundaryProps) {
  const c = palette[Appearance.getColorScheme() === 'dark' ? 'dark' : 'light']
  useEffect(() => {
    void SplashScreen.hideAsync().catch(() => {})
    void reportRenderError(error)
  }, [error])
  return (
    <View
      style={{
        flex: 1,
        backgroundColor: c.bg,
        justifyContent: 'center',
        padding: 32,
        gap: 18,
      }}
    >
      <StatusBar
        style={Appearance.getColorScheme() === 'dark' ? 'light' : 'dark'}
      />
      <Text style={{ color: c.text, fontSize: 26, fontWeight: '600' }}>
        Let’s get you back
      </Text>
      <Text style={{ color: c.text2, fontSize: 16, lineHeight: 24 }}>
        This screen couldn’t load. If you were making a trade, check Activity
        before placing it again.
      </Text>
      <Pressable
        accessibilityRole="button"
        onPress={() => {
          void logCrashBreadcrumb('Recovery retry tapped')
          void retry().catch(() => {})
        }}
        style={{
          backgroundColor: c.ink,
          padding: 16,
          borderRadius: 16,
          alignItems: 'center',
        }}
      >
        <Text style={{ color: c.onInk, fontSize: 16, fontWeight: '600' }}>
          Try again
        </Text>
      </Pressable>
    </View>
  )
}
