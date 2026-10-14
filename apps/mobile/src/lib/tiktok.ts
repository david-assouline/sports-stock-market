import { Platform } from 'react-native'

import TikTokBusiness, {
  type TikTokEventName,
} from '../../modules/tiktok-business'
import type { AnalyticsEvent } from '@/lib/analytics-events'

// TikTok ads attribution (Android only). Off until the Events Manager IDs are
// set in eas.json's build env; they reach players over the air, so turning it
// on needs no store build. Without them nothing is initialized or sent.
const APP_ID = process.env.EXPO_PUBLIC_TIKTOK_APP_ID ?? ''
const TT_APP_ID = process.env.EXPO_PUBLIC_TIKTOK_TT_APP_ID ?? ''
const APP_SECRET = process.env.EXPO_PUBLIC_TIKTOK_APP_SECRET ?? ''

let ready: Promise<boolean> | null = null

/** Starts the SDK once (install, launch and retention are then automatic). */
export function initializeTikTok(): Promise<boolean> {
  if (!ready) {
    ready =
      Platform.OS === 'android' &&
      TikTokBusiness &&
      APP_ID &&
      TT_APP_ID &&
      APP_SECRET
        ? TikTokBusiness.initialize(APP_ID, TT_APP_ID, APP_SECRET, __DEV__)
            .then(() => true)
            .catch(() => false)
        : Promise.resolve(false)
  }
  return ready
}

// Only what TikTok ads optimize for. No user IDs, names or amounts are sent.
const EVENTS: Partial<Record<AnalyticsEvent['name'], TikTokEventName>> = {
  sign_up: 'Registration',
  login: 'Login',
  // Buying spends Sporty Coins; TikTok can optimize for a player's first one.
  trade_buy: 'SpendCredits',
}

export async function trackTikTok(event: AnalyticsEvent) {
  const name = EVENTS[event.name]
  if (!name || !(await initializeTikTok())) return
  try {
    TikTokBusiness?.track(name)
  } catch {
    // Ads attribution must never affect the app.
  }
}
