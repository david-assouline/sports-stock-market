import { Platform } from 'react-native'

import {
  eventParams,
  signupWeek,
  type AnalyticsEvent,
} from '@/lib/analytics-events'
import { trackTikTok } from '@/lib/tiktok'

export type { AnalyticsEvent } from '@/lib/analytics-events'

async function sdk() {
  // Lazy loading also keeps Expo Go / an older development binary usable.
  // Collection begins with the native defaults in firebase.json.
  return import('@react-native-firebase/analytics')
}

export async function trackScreen(screen: string) {
  if (__DEV__) return
  if (Platform.OS !== 'ios' && Platform.OS !== 'android') return
  try {
    const { getAnalytics, logScreenView } = await sdk()
    await logScreenView(getAnalytics(), {
      screen_name: screen,
      screen_class: screen,
    })
  } catch {
    // Analytics must never block navigation or account/game actions.
    if (__DEV__)
      console.warn(
        'Analytics unavailable; rebuild the development app with Firebase.'
      )
  }
}

/** Fire and forget: call with `void`, only after the action succeeded. */
export async function trackEvent(event: AnalyticsEvent) {
  if (__DEV__) return
  if (Platform.OS !== 'ios' && Platform.OS !== 'android') return
  void trackTikTok(event)
  try {
    const { getAnalytics, logEvent, logLogin, logSignUp } = await sdk()
    const analytics = getAnalytics()
    if (event.name === 'login')
      await logLogin(analytics, { method: event.method })
    else if (event.name === 'sign_up')
      await logSignUp(analytics, { method: event.method })
    else {
      const name: string = event.name
      await logEvent(analytics, name, eventParams(event))
    }
  } catch {
    if (__DEV__) console.warn('Analytics event was not recorded.')
  }
}

/**
 * Tags this install with the signed-in account's sign-up week (GA4 user
 * property `signup_week`), or clears it when signed out.
 */
export async function setSignupWeek(createdAt: string | undefined) {
  if (__DEV__) return
  if (Platform.OS !== 'ios' && Platform.OS !== 'android') return
  try {
    const { getAnalytics, setUserProperty } = await sdk()
    await setUserProperty(getAnalytics(), 'signup_week', signupWeek(createdAt))
  } catch {
    /* Analytics never blocks sign-in. */
  }
}

/** Disable native collection in development; custom events are also gated above. */
export async function initializeAnalytics() {
  if (Platform.OS !== 'ios' && Platform.OS !== 'android') return
  try {
    const { getAnalytics, setAnalyticsCollectionEnabled } = await sdk()
    await setAnalyticsCollectionEnabled(getAnalytics(), !__DEV__)
  } catch {
    /* Non-native previews do not have Firebase. */
  }
}
