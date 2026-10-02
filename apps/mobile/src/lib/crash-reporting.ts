import { Platform } from 'react-native'
import { analyticsScreen } from '@/lib/analytics-screen'
import { renderDiagnostic } from '@/lib/crash-diagnostic'

async function sdk() {
  return import('@react-native-firebase/crashlytics')
}

export async function initializeCrashReporting() {
  if (Platform.OS !== 'ios' && Platform.OS !== 'android') return
  try {
    const { getCrashlytics, setAttribute } = await sdk()
    await setAttribute(
      getCrashlytics(),
      'build_type',
      __DEV__ ? 'development' : 'production'
    )
  } catch {
    // Native collection starts automatically; Expo Go remains usable.
  }
}

/** Fixed route names only; never send route IDs, invite codes or auth URLs. */
export async function setCrashScreen(pathname: string) {
  if (Platform.OS !== 'ios' && Platform.OS !== 'android') return
  try {
    const { getCrashlytics, setAttribute } = await sdk()
    await setAttribute(
      getCrashlytics(),
      'screen',
      analyticsScreen(pathname) ?? 'unknown'
    )
  } catch {
    // Diagnostics must not block the app, including Expo Go / old binaries.
  }
}

export async function reportRenderError(error: Error) {
  try {
    const { getCrashlytics, recordError } = await sdk()
    // Keep stack locations for debugging, but remove arbitrary error messages
    // and URL query parameters, which could contain account data.
    recordError(
      getCrashlytics(),
      renderDiagnostic(error),
      'Screen rendering failed'
    )
  } catch {
    // Recovery remains usable if reporting is unavailable.
  }
}
