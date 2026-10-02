import { Platform } from 'react-native'

/** No player identifiers, amounts, codes, credentials or arbitrary properties. */
type AnalyticsEvent =
  | { name: 'login'; method: 'email' | 'apple' | 'google' }
  | { name: 'onboarding_complete' }
  | {
      name: 'trade_complete'
      side: 'buy' | 'sell'
      sport: 'NFL' | 'NBA' | 'NHL' | 'MLB'
    }

async function sdk() {
  // Lazy loading also keeps Expo Go / an older development binary usable.
  // Collection begins with the native defaults in firebase.json.
  return import('@react-native-firebase/analytics')
}

export async function trackScreen(screen: string) {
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

export async function trackEvent(event: AnalyticsEvent) {
  if (Platform.OS !== 'ios' && Platform.OS !== 'android') return
  try {
    const { getAnalytics, logEvent, logLogin } = await sdk()
    const analytics = getAnalytics()
    if (event.name === 'login')
      await logLogin(analytics, { method: event.method })
    else if (event.name === 'trade_complete') {
      await logEvent(analytics, event.name, {
        side: event.side,
        sport: event.sport,
      })
    } else await logEvent(analytics, event.name)
  } catch {
    if (__DEV__) console.warn('Analytics event was not recorded.')
  }
}
