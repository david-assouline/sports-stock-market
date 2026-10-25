import {
  getTrackingPermissionsAsync,
  requestTrackingPermissionsAsync,
} from 'expo-tracking-transparency'
import { Platform } from 'react-native'
import { Settings } from 'react-native-fbsdk-next'

let asked: Promise<void> | null = null

/**
 * iOS only: asks for App Tracking Transparency once a player has finished
 * onboarding, then tells the Meta SDK the answer so it can attribute installs
 * to Meta ads. iOS shows the prompt a single time; later calls just re-read
 * the stored answer. Android needs neither step (see plugins/with-meta-sdk.js).
 */
export function requestMetaTracking(): Promise<void> {
  if (Platform.OS !== 'ios') return Promise.resolve()
  if (!asked) {
    asked = (async () => {
      try {
        const current = await getTrackingPermissionsAsync()
        const { granted } = current.canAskAgain
          ? await requestTrackingPermissionsAsync()
          : current
        await Settings.setAdvertiserTrackingEnabled(granted)
      } catch {
        // Ads attribution must never affect the app.
      }
    })()
  }
  return asked
}
