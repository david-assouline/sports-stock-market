import { requireOptionalNativeModule } from 'expo'

/** TikTok App Events standard event names this app sends. */
export type TikTokEventName = 'Registration' | 'Login' | 'SpendCredits'

interface TikTokBusinessNative {
  initialize(
    appId: string,
    ttAppId: string,
    appSecret: string,
    debug: boolean
  ): Promise<void>
  track(name: TikTokEventName): void
}

// Optional: Android builds made before this module existed (and iOS, which
// doesn't have it) get null instead of a crash.
export default requireOptionalNativeModule<TikTokBusinessNative>(
  'TikTokBusiness'
)
