import { Platform } from 'react-native'

import type { AnalyticsEvent } from '@/lib/analytics-events'

// AppsFlyer install attribution (the MMP for AppLovin ads), Android and iOS.
// Off until EXPO_PUBLIC_APPSFLYER_DEV_KEY is set in eas.json's build env;
// without it nothing is initialized or sent.
const DEV_KEY = process.env.EXPO_PUBLIC_APPSFLYER_DEV_KEY ?? ''
// The App Store ID (eas.json submit.production.ios.ascAppId). iOS only.
const IOS_APP_ID = '6818886002'

type AppsFlyerSdk = (typeof import('react-native-appsflyer'))['AppsFlyer']

let ready: Promise<AppsFlyerSdk | null> | null = null

async function askToTrack() {
  // The App Tracking Transparency prompt must come before init() so the
  // first launch can carry the IDFA. Declining still attributes via SKAN.
  if (Platform.OS !== 'ios') return
  const { getTrackingPermissionsAsync, requestTrackingPermissionsAsync } =
    await import('expo-tracking-transparency')
  const { canAskAgain, granted } = await getTrackingPermissionsAsync()
  if (!granted && canAskAgain) await requestTrackingPermissionsAsync()
}

async function start(): Promise<AppsFlyerSdk | null> {
  if (Platform.OS !== 'ios' && Platform.OS !== 'android') return null
  if (!DEV_KEY) return null
  try {
    await askToTrack()
    // Lazy: builds without the native module (older store builds, Expo Go)
    // throw on import, and attribution must never affect the app.
    const { AppsFlyer } = await import('react-native-appsflyer')
    await AppsFlyer.init({
      devKey: DEV_KEY,
      appId: Platform.OS === 'ios' ? IOS_APP_ID : null,
    })
    // start() belongs inside the session-ready callback; don't wait forever.
    await new Promise<void>((resolve) => {
      setTimeout(resolve, 5000)
      void AppsFlyer.registerSessionReadyListener(() => resolve())
    })
    await AppsFlyer.start()
    return AppsFlyer
  } catch {
    return null
  }
}

/** Starts the SDK once (install and app opens are then automatic). */
export function initializeAppsFlyer() {
  if (!ready) ready = start()
  return ready
}

// Only what AppLovin optimizes for, as post-install events. No user IDs,
// names or amounts are sent, and nothing is reported as a purchase: Sporty
// Coins are never bought.
const EVENTS: Partial<Record<AnalyticsEvent['name'], string>> = {
  sign_up: 'af_complete_registration',
  login: 'af_login',
  first_trade: 'first_trade',
}

export async function trackAppsFlyer(event: AnalyticsEvent) {
  const name = EVENTS[event.name]
  if (!name) return
  const sdk = await initializeAppsFlyer()
  try {
    await sdk?.logEvent({ eventName: name })
  } catch {
    // Ads attribution must never affect the app.
  }
}
