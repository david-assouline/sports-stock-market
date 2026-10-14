# Analytics and crash reporting

One page for what the app and website measure, where to see it, how to check
it works, and what the store privacy forms must say. Setup history and the
2026-10-02 verification evidence stay in `docs/google-analytics.md` and
`docs/crash-reporting.md`.

## What runs where

| Surface     | Tool                                       | Where to look                                                                                                                                                       |
| ----------- | ------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| iOS/Android | Google Analytics for Firebase (RNFB 26.4)  | Firebase project `sportystocks` → Analytics, or GA4 property `557174592` (streams: iOS `15951932489`, Android `15952110113`)                                        |
| iOS/Android | Firebase Crashlytics                       | https://console.firebase.google.com/project/sportystocks/crashlytics                                                                                                |
| iOS/Android | AppsFlyer SDK (`react-native-appsflyer` 7) | AppsFlyer dashboard (MMP for AppLovin ads). Off until `EXPO_PUBLIC_APPSFLYER_DEV_KEY` is set in `eas.json` (ships over the air). See "AppsFlyer and AppLovin" below |
| Website     | GA4 via `NEXT_PUBLIC_GA_MEASUREMENT_ID`    | The website's own GA4 property (not `557174592`). Loads only when `VERCEL_ENV === 'production'`                                                                     |
| Website     | Vercel Web Analytics (`@vercel/analytics`) | Vercel → `scoresync-projects/sporty-stocks` → Analytics. Sends nothing in local dev; previews are reported as the Preview environment                               |

Code: `apps/mobile/src/lib/analytics-events.ts` (catalogue and parameters),
`analytics.ts` (sending), `analytics-screen.ts` (screen names),
`crash-reporting.ts`, `components/crash-recovery.tsx`, `firebase.json`;
website `src/components/google-analytics.tsx` and `src/app/layout.tsx`.

## Mobile event catalogue

Events fire only after the action succeeded on the server. Analytics failures
never block or fail the action. Analytics has **no user ID**: events are tied to
the Firebase app-instance ID only.

| Event                      | When                                                                                                  | Parameters                                                                  |
| -------------------------- | ----------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| `screen_view`              | Every route change (Expo Router pathname → fixed name)                                                | `screen_name`/`screen_class` from the allowlist below                       |
| `login`                    | Successful email, Apple or Google sign-in                                                             | `method`: `email` \| `apple` \| `google`                                    |
| `sign_up`                  | Onboarding saved: a new player now exists                                                             | `method` (from the Supabase identity provider)                              |
| `onboarding_complete`      | Same moment as `sign_up`                                                                              | `with_team`: `yes` \| `no`                                                  |
| `first_trade`              | Server confirms the account's first-ever completed buy or sell across devices                         | `side`: `buy` \| `sell`; `sport`                                            |
| `my_team_set`              | Favorite team saved (onboarding or Edit profile; clearing it is not logged)                           | `ticker`, `sport`, `source`: `onboarding` \| `profile`                      |
| `trade_buy` / `trade_sell` | Server confirmed the trade                                                                            | `ticker`, `sport` (sport name, e.g. `Hockey`), `quantity`, `amount_bucket`  |
| `invite_shared`            | Share sheet reported "shared" (iOS; Android always reports it) or invite email accepted by the server | `method`: `share_sheet` \| `email`                                          |
| `invite_redeemed`          | Referral code accepted                                                                                | `source`: `link` \| `code`; `status`: `completed` (bonus paid) \| `pending` |
| `share_card_shared`        | Share sheet opened with an image card (expo-sharing cannot tell share from dismiss)                   | `card`: `sale` \| `rank` \| `position`                                      |
| `challenge_complete`       | Reward celebration acknowledged (once per reward)                                                     | `title`: server catalogue name of the challenge                             |
| `badge_earned`             | Same, for badges                                                                                      | `title`: server catalogue name of the badge                                 |

`amount_bucket` is the trade's Sporty Coin total in bands: `0`, `<10`,
`10-49`, `50-99`, `100-499`, `500-999`, `1000+`. The exact total is never sent.

Screen names: `home`, `market`, `shop`, `ranks`, `profile`, `trade`,
`activity`, `achievements`, `edit_profile`, `feedback`, `onboarding`,
`sign_in`, `forgot_password`, `reset_password`, `account_loading`,
`auth_callback`, `player_search`, `invite_friends`, `report_player`, `team`,
`player_profile`, `invite_link`. Unknown paths send nothing; IDs and invite
codes in paths are never sent.

Never send: email, username, Supabase user ID, invite/referral codes, balances
or exact amounts, free text, URLs or error messages. Add new events to the
union in `analytics-events.ts` and to this table.

To use parameters in GA4 reports (not just DebugView), register them once in
GA4 → Admin → Custom definitions: event-scoped dimensions `method`, `ticker`,
`sport`, `source`, `status`, `card`, `title`, `with_team`, `amount_bucket`,
and a custom metric `quantity`.

`trade_complete` (side/league) was replaced by `trade_buy`/`trade_sell` on
2026-10-04. Builds running older JavaScript still send the old event until
they take the OTA update.

`first_trade` was added on 2026-10-06. The trade RPC reads the server-owned
`has_completed_first_trade` flag while holding the same account row lock used
for trading, then sets it with the successful trade. The flag survives transaction
cleanup and returns `is_first_trade` only for the first successful transaction.
Existing traders were backfilled from retained trades and preserved `last_trade_at`;
all 92 historical trading accounts in the prelaunch backup were verified marked.
Existing traders are not counted as new traders. Bonuses and season payouts do not count.
The app sends the event only for an explicit `true` response. Telemetry remains
best effort: a lost successful response or an app termination can miss the event.
There is no retry that could duplicate the trade, and no claim of guaranteed
analytics delivery. The database migration is backward compatible; the mobile
JavaScript was published for Android production on 2026-10-06 (update group
`f9b4c5fd-ddb8-4728-9d31-e9129e73d35b`); installed build23 is compatible.
Live delivery remains unverified. Normal Firebase event uploads may batch for
approximately one hour; use DebugView for immediate device verification.

## Crash reporting

- Native crashes: captured by the Crashlytics SDK.
- Uncaught JS errors and unhandled promise rejections: RNFB installs a global
  handler when `getCrashlytics()` first runs (`initializeCrashReporting()` in
  the root layout). `crashlytics_is_error_generation_on_js_crash_enabled` and
  handler chaining are on in `firebase.json`.
- Render errors: the root Expo Router `ErrorBoundary` (`CrashRecovery`) shows
  the recovery screen, writes the breadcrumb `Recovery screen shown` and records
  a non-fatal `Screen rendering failed` with the message stripped and URL query
  strings removed from the stack. Tapping Try again writes `Recovery retry
tapped`.
- Context: custom key `screen` (fixed name), `build_type`, and the **user ID set
  to the Supabase user UUID** while signed in (cleared on sign-out). No email or
  username.
- Development: `crashlytics_debug_enabled: false` keeps collection off in
  `__DEV__` builds; RNFB skips `log`/`recordError` while collection is off.
  Test with a preview or production build.

## Opt-out and consent

There is no in-app analytics or crash-reporting opt-out, and no consent
prompt. Analytics and Crashlytics collection is on for all release users.
Advertising ID, IDFV, ad personalization and ad-network registration are off
for Firebase in `firebase.json`; Android blocks the two ADSERVICES permissions.
AppsFlyer is separate: iOS shows the App Tracking Transparency prompt before
it starts, and Android reads the advertising ID. If you add
an opt-out later, call `setAnalyticsCollectionEnabled` and
`setCrashlyticsCollectionEnabled` from the toggle and answer "optional" on the
Play form.

Development builds also send Analytics events to the production property
(needed for DebugView). Filter them in GA4 with the DebugView/developer traffic
filter if they skew reports.

## How to verify

Analytics (DebugView: Firebase → Analytics → DebugView, or GA4 → Admin →
DebugView):

- iOS simulator/dev build: `xcrun simctl launch booted com.sportystocks.app -FIRDebugEnabled`
  (or add `-FIRDebugEnabled` to the Xcode scheme's launch arguments). Turn off
  with `-FIRDebugDisabled`.
- Android device/emulator: `adb shell setprop debug.firebase.analytics.app com.sportystocks.twa`,
  then relaunch the app. Turn off with `adb shell setprop debug.firebase.analytics.app .none.`
- Do one of each: sign in, buy, sell, share an invite, open a share card, then
  check each event and its parameters in DebugView and that nothing personal
  appears.

Crashlytics: in a preview/production build, trigger a render error or test
crash, relaunch the app (reports upload on next launch), then confirm the
issue, the `screen` key and the user ID in the Crashlytics console. Native
symbols upload during EAS builds (verified for iOS); Hermes JS stacks need the
build's source maps.

Website: on the production domain, open DevTools → Network and confirm
requests to `googletagmanager.com` and `/_vercel/insights`; on a preview URL or
`npm run dev`, confirm there is no `googletagmanager.com` request.

## Store privacy answers

What the app collects through analytics/crash tools, in addition to the account
data already declared (email, username/avatar, user ID, feedback, gameplay
records). Re-check Google's own list at
https://firebase.google.com/docs/android/play-data-disclosure when filling
the forms.

### App Store → App Privacy (iOS: Firebase + AppsFlyer)

Tracking: **Yes**. AppsFlyer links installs to AppLovin ads using the IDFA
(only after the ATT prompt is accepted) and data shared with the ad network.
Review notes must say the app shows the ATT prompt on first launch.

| Data type                           | Linked to user | Tracking | Purposes                                              | Why                                                   |
| ----------------------------------- | -------------- | -------- | ----------------------------------------------------- | ----------------------------------------------------- |
| Identifiers → User ID               | Yes            | No       | App Functionality, Analytics                          | Account, and Crashlytics user ID on crash reports     |
| Identifiers → Device ID             | Yes            | Yes      | Analytics, App Functionality, Third-Party Advertising | Firebase/Crashlytics IDs; IDFA and IDFV for AppsFlyer |
| Usage Data → Product Interaction    | No             | Yes      | Analytics, Third-Party Advertising                    | Screen views, events; AppsFlyer installs/opens/events |
| Usage Data → Advertising Data       | No             | Yes      | Third-Party Advertising                               | Which ad led to the install (AppsFlyer)               |
| Diagnostics → Crash Data            | Yes            | No       | App Functionality                                     | Crashlytics, tagged with the user ID                  |
| Diagnostics → Other Diagnostic Data | Yes            | No       | App Functionality                                     | Crashlytics device state, breadcrumbs, custom keys    |
| Location → Coarse Location          | No             | Yes      | Analytics, Third-Party Advertising                    | GA and AppsFlyer derive city/country from the IP      |

Not collected: precise location, contacts, purchases (Sporty Coins have no
cash value), health, browsing history.

### Google Play → Data safety (Android: Firebase + AppsFlyer)

- Does the app collect or share user data: **Yes**. Encrypted in transit:
  **Yes**. Users can request deletion: **Yes** (`https://www.sportystocks.com/delete-account`).
- Collection is **required** (no opt-out exists).
- Firebase and AppsFlyer process data on our behalf, so their data counts as
  **collected**. AppsFlyer forwards attribution to AppLovin for its own ad
  measurement, so App interactions and Device or other IDs are also
  **shared**.

| Category → type                        | Collected | Shared (AppLovin) | Purposes                                                                      |
| -------------------------------------- | --------- | ----------------- | ----------------------------------------------------------------------------- |
| Personal info → User IDs               | Yes       | No                | App functionality, Analytics (crash reports carry the user ID)                |
| App activity → App interactions        | Yes       | Yes               | Analytics; shared for Advertising or marketing (installs, opens, sign-ups)    |
| App info and performance → Crash logs  | Yes       | No                | App functionality, Analytics                                                  |
| App info and performance → Diagnostics | Yes       | No                | App functionality, Analytics                                                  |
| Device or other IDs                    | Yes       | Yes               | Analytics, Advertising or marketing; Advertising ID shared for ad attribution |
| Location → Approximate location        | Yes       | No                | Analytics (derived from IP by Google Analytics and AppsFlyer)                 |

Play Console → App content → **Advertising ID: Yes**, uses Analytics and
Advertising or marketing (AppsFlyer reads it; the `AD_ID` permission comes from
its manifest and is not blocked). Any Android build with AppsFlyer needs this
answer before review.

## AppsFlyer and AppLovin

`src/lib/appsflyer.ts`, on iOS and Android. Replaced the Meta SDK and the
TikTok module on 2026-10-14.

- Turning it on: add `EXPO_PUBLIC_APPSFLYER_DEV_KEY` (AppsFlyer → App
  settings → Dev key) to the `production` and `preview` env in `eas.json`.
  The dev key is meant to ship in the client. Players need a store build with
  the native SDK; older builds skip it because the import fails.
- Startup: iOS asks for tracking permission (App Tracking Transparency), then
  `init` → session ready → `start`. Installs and app opens are automatic.
- Events from `trackEvent`: `sign_up` → `af_complete_registration`, `login` →
  `af_login`, `first_trade` → `first_trade`. No parameters, user IDs or
  amounts. Map them in AppLovin as post-install events; nothing is a
  checkout, because Sporty Coins are never bought.
- iOS SKAN: `app.json` sets AppsFlyer as the SKAN postback endpoint and adds
  AppLovin's SKAdNetwork ID (`ludvb6z3bs`).
- The AppLovin SDK key lives only in AppsFlyer → Integrated partners →
  AppLovin. Never commit it.
- Verify: AppsFlyer → SDK integration tests, with a test device registered.

Daily-share reveal records `daily_share_revealed` with only the sport name. This is a client reveal interaction (it may repeat after restarting before acknowledgement), not a grant counter, registration or first-trade conversion. Gifts use a server BONUS ledger entry and never fire `trade_buy` or `first_trade`.
