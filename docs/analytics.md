# Analytics and crash reporting

One page for what the app and website measure, where to see it, how to check
it works, and what the store privacy forms must say. Setup history and the
2026-10-02 verification evidence stay in `docs/google-analytics.md` and
`docs/crash-reporting.md`.

## What runs where

| Surface      | Tool                                                           | Where to look                                                                                                                                                                                       |
| ------------ | -------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| iOS/Android  | Google Analytics for Firebase (RNFB 26.4)                      | Firebase project `sportystocks` → Analytics, or GA4 property `557174592` (streams: iOS `15951932489`, Android `15952110113`)                                                                        |
| iOS/Android  | Firebase Crashlytics                                           | https://console.firebase.google.com/project/sportystocks/crashlytics                                                                                                                                |
| iOS/Android  | Meta SDK (`react-native-fbsdk-next`)                           | Meta Events Manager for app ID `1280902063789192`. Install and app-open events only; on iOS JavaScript only passes the ATT answer (`src/lib/meta.ts`)                                               |
| Android only | TikTok App Events SDK (local module `modules/tiktok-business`) | TikTok Events Manager. Off until `EXPO_PUBLIC_TIKTOK_APP_ID`, `EXPO_PUBLIC_TIKTOK_TT_APP_ID` and `EXPO_PUBLIC_TIKTOK_APP_SECRET` are set in `eas.json` (ships over the air). See "TikTok ads" below |
| Website      | GA4 via `NEXT_PUBLIC_GA_MEASUREMENT_ID`                        | The website's own GA4 property (not `557174592`). Loads only when `VERCEL_ENV === 'production'`                                                                                                     |
| Website      | Vercel Web Analytics (`@vercel/analytics`)                     | Vercel → `scoresync-projects/sporty-stocks` → Analytics. Sends nothing in local dev; previews are reported as the Preview environment                                                               |

Code: `apps/mobile/src/lib/analytics-events.ts` (catalogue and parameters),
`analytics.ts` (sending), `analytics-screen.ts` (screen names),
`crash-reporting.ts`, `components/crash-recovery.tsx`, `firebase.json`;
website `src/components/google-analytics.tsx` and `src/app/layout.tsx`.

## Mobile event catalogue

Events fire only after the action succeeded on the server. Analytics failures
never block or fail the action. Analytics has **no user ID**: events are tied to
the Firebase app-instance ID only.
One coarse user property, `signup_week` (the account's ISO sign-up week, such
as `2026-W44`; cleared when signed out), lets reports split by cohort without
identifying anyone (`setSignupWeek` in `analytics.ts`, added 2026-11-01). It
is registered as a user-scoped custom dimension in GA4 (2026-11-01).

| Event                      | When                                                                                                              | Parameters                                                                                                                                         |
| -------------------------- | ----------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| `screen_view`              | Every route change (Expo Router pathname → fixed name)                                                            | `screen_name`/`screen_class` from the allowlist below                                                                                              |
| `login`                    | Successful email, Apple or Google sign-in                                                                         | `method`: `email` \| `apple` \| `google`                                                                                                           |
| `sign_up`                  | Onboarding saved: a new player now exists                                                                         | `method` (from the Supabase identity provider)                                                                                                     |
| `onboarding_complete`      | Same moment as `sign_up`                                                                                          | `with_team`: `yes` \| `no`                                                                                                                         |
| `first_trade`              | Server confirms the account's first-ever completed buy or sell across devices                                     | `side`: `buy` \| `sell`; `sport`; `since_signup`: `<5m` \| `<1h` \| `<1d` \| `<7d` \| `7d+` \| `unknown`; `from`: `guest` \| `direct` \| `unknown` |
| `my_team_set`              | Favorite team saved (onboarding or Edit profile; clearing it is not logged)                                       | `ticker`, `sport`, `source`: `onboarding` \| `profile`                                                                                             |
| `trade_buy` / `trade_sell` | Server confirmed the trade                                                                                        | `ticker`, `sport` (sport name, e.g. `Hockey`), `quantity`, `amount_bucket`                                                                         |
| `invite_shared`            | Share sheet reported "shared" (iOS; Android always reports it) or invite email accepted by the server             | `method`: `share_sheet` \| `email`                                                                                                                 |
| `invite_redeemed`          | Referral code accepted                                                                                            | `source`: `link` \| `code`; `status`: `completed` (bonus paid) \| `pending`                                                                        |
| `share_card_shared`        | Share sheet opened with an image card (expo-sharing cannot tell share from dismiss)                               | `card`: `sale` \| `rank` \| `position` \| `draft` \| `recap` \| `wrapped`                                                                          |
| `challenge_complete`       | Reward celebration acknowledged (once per reward)                                                                 | `title`: server catalogue name of the challenge                                                                                                    |
| `badge_earned`             | Same, for badges                                                                                                  | `title`: server catalogue name of the badge                                                                                                        |
| `draft_started`            | First pick of the day's Daily Draft saved                                                                         | `signed_in`: `yes` \| `no`                                                                                                                         |
| `draft_submitted`          | Fifth pick saved (the draft is in)                                                                                | `signed_in`; `longshots`: long shots picked, 0-5                                                                                                   |
| `draft_shared`             | Share sheet opened for a draft result (text with the result link; iOS adds the card image)                        | `status`: `live` \| `final`                                                                                                                        |
| `signup_prompted`          | A guest tried an account-only action and was sent to sign-in                                                      | `trigger`: `trade` \| `holders` \| `gate` \| `gift`                                                                                                |
| `first_team_picked`        | A guest tapped a team in the first-team picker                                                                    | `sport`                                                                                                                                            |
| `guest_gift_claimed`       | A gift drawn as a guest moved into the new account                                                                | none                                                                                                                                               |
| `push_permission`          | A notification permission request answered                                                                        | `prompt`: `provisional` \| `full`; `outcome`: `granted` \| `provisional` \| `denied`                                                               |
| `team_watched`             | A team starred on its page (watchlist)                                                                            | none                                                                                                                                               |
| `team_unwatched`           | A team unstarred                                                                                                  | none                                                                                                                                               |
| `price_alert_set`          | An alert price saved on a watched team                                                                            | none                                                                                                                                               |
| `recap_viewed`             | The weekly recap screen opened                                                                                    | none                                                                                                                                               |
| `group_created`            | A private group created                                                                                           | none                                                                                                                                               |
| `group_shared`             | A group's invite shared                                                                                           | none                                                                                                                                               |
| `group_joined`             | A private group joined                                                                                            | `source`: `link` \| `code`                                                                                                                         |
| `quick_trade_opened`       | The trade sheet opened by long-pressing a team row (added 2026-11-02)                                             | `side`: `buy` \| `sell`                                                                                                                            |
| `push_setting_changed`     | A switch in Profile → Notifications changed and saved                                                             | `setting`: `games` \| `alerts` \| `recap` \| `gifts` \| `friends` \| `seasons`; `on`: `yes` \| `no`                                                |
| `season_reminder_set`      | Remind me tapped on an off-season sport in Market                                                                 | `sport`                                                                                                                                            |
| `wrapped_viewed`           | A Season Wrapped screen opened                                                                                    | none                                                                                                                                               |
| `duel_challenged`          | A friend challenged to this week's head-to-head                                                                   | none                                                                                                                                               |
| `duel_answered`            | A head-to-head challenge accepted or declined                                                                     | `accepted`: `yes` \| `no`                                                                                                                          |
| `shop_purchase`            | A Shop item or the season pass bought with Sporty Coins                                                           | `item`: the cosmetic key, such as `frame-gold`                                                                                                     |
| `cosmetic_worn`            | A cosmetic put on or taken off                                                                                    | `kind`: `frame` \| `flair` \| `effect` \| `theme`; `on`: `yes` \| `no`                                                                             |
| `auth_started`             | A sign-in or account-creation button tapped                                                                       | `method`: `email` \| `apple` \| `google`; `flow`: `create` \| `sign_in`                                                                            |
| `auth_result`              | That attempt finished, or an emailed confirmation link signed an email account in (`confirmed`, added 2026-11-01) | `method`; `outcome`: `success` \| `cancelled` \| `error` \| `confirmation_required` \| `confirmed`                                                 |

`amount_bucket` is the trade's Sporty Coin total in bands: `0`, `<10`,
`10-49`, `50-99`, `100-499`, `500-999`, `1000+`. The exact total is never sent.

Screen names: `home`, `market`, `shop`, `ranks`, `profile`, `trade`,
`activity`, `achievements`, `edit_profile`, `feedback`, `onboarding`,
`sign_in`, `forgot_password`, `reset_password`, `account_loading`,
`auth_callback`, `player_search`, `invite_friends`, `report_player`, `team`,
`player_profile`, `invite_link`, `first_team`, `market_activity`, `weekly_recap`, `new_group`, `group`, `season_wrapped`, `game_day`, `playoffs`. Unknown paths send nothing; IDs and invite
codes in paths are never sent.

Never send: email, username, Supabase user ID, invite/referral codes, balances
or exact amounts, free text, URLs or error messages. Add new events to the
union in `analytics-events.ts` and to this table.

To use parameters in GA4 reports (not just DebugView), register them in
GA4 → Admin → Custom definitions (property 557174592, which holds the iOS,
Android and website streams). Registered as of 2026-11-01: event-scoped
dimensions `amount_bucket`, `card`, `flow`, `from`, `method`, `outcome`,
`prompt`, `side`, `signed_in`, `since_signup`, `source`, `sport`, `status`,
`store`, `ticker`, `title`, `trigger`, `with_team`, and custom metrics
`quantity` and `longshots`. A new parameter needs its own entry here. Values
only appear in reports from the day it's registered, not retroactively.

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

`first_trade` `from` (added 2026-11-01): `guest` when this install was used
signed out, past the sign-in screens, before the account's `created_at`
(`apps/mobile/src/lib/guest-origin.ts`); `direct` otherwise; `unknown` without a
creation time. It reuses the registered `from` dimension, so no new GA4 setup.

## Website events

The website sends GA4 custom events from the Daily Draft (`/draft`) and from
every store badge, through `window.gtag`, which exists only in production
(`src/components/google-analytics.tsx`). Same rules as the app: no IDs, no
URLs, no free text.

| Event             | When                                                                                           | Parameters                            |
| ----------------- | ---------------------------------------------------------------------------------------------- | ------------------------------------- |
| `draft_started`   | First pick of the day's draft saved                                                            | `signed_in`: `no`                     |
| `draft_submitted` | Fifth pick saved                                                                               | `signed_in`: `no`; `longshots`        |
| `draft_shared`    | Share button on a result (native share sheet or copied)                                        | `status`; `method`: `share` \| `copy` |
| `draft_app_click` | "Play daily in the app" store badge area clicked                                               | `from`: `play` \| `result`            |
| `store_click`     | Any App Store or Google Play badge clicked (added 2026-11-01); GA's page fields say which page | `store`: `ios` \| `android`           |

Code: `src/app/draft/analytics.ts`; `store_click` is a delegated listener in
`src/components/google-analytics.tsx`, keyed on the badges' `data-store`.
Website Play links also carry `referrer=utm_source=sportystocks.com&utm_medium=website`
for Play Console acquisition reports. App Store links carry
`pt=129303591&ct=website&mt=8`, so App Store Connect → Analytics → Campaigns
shows website installs (once at least 5 accounts install through it).

Since 2026-11-01 the Android app also stores the Play install referrer on the
account once onboarding is done (`apps/mobile/src/lib/install-referrer.ts`,
RPC `record_install_referrer`). It lands in `install_attributions` (service
role only, never in `users`), with `utm_source` parsed out, so sign-ups and
first trades can be split by source in SQL. The first device to report wins.
iOS has no install referrer.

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
in `firebase.json`; Android blocks the two ADSERVICES permissions. If you add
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

### App Store → App Privacy (iOS: Firebase + Meta SDK)

Tracking: **Yes**. The Meta SDK links installs and app opens to our Meta ads
(we advertise the app; no ads run inside it), using the IDFA only after the
App Tracking Transparency prompt is accepted. The prompt appears once, right
after a player finishes onboarding (existing players see it on their next
launch); `src/lib/meta.ts`. Review notes must say where it appears.

| Data type                           | Linked to user | Tracking | Purposes                                                           | Why                                                 |
| ----------------------------------- | -------------- | -------- | ------------------------------------------------------------------ | --------------------------------------------------- |
| Identifiers → User ID               | Yes            | No       | App Functionality, Analytics                                       | Account, and Crashlytics user ID on crash reports   |
| Identifiers → Device ID             | Yes            | Yes      | Analytics, App Functionality, Developer's Advertising or Marketing | Firebase/Crashlytics IDs; IDFA and IDFV for Meta    |
| Usage Data → Product Interaction    | No             | Yes      | Analytics, Developer's Advertising or Marketing                    | Screen views, events; Meta installs and app opens   |
| Usage Data → Advertising Data       | No             | Yes      | Developer's Advertising or Marketing                               | Which Meta ad led to the install                    |
| Diagnostics → Crash Data            | Yes            | No       | App Functionality                                                  | Crashlytics, tagged with the user ID                |
| Diagnostics → Other Diagnostic Data | Yes            | No       | App Functionality                                                  | Crashlytics device state, breadcrumbs, custom keys  |
| Location → Coarse Location          | No             | Yes      | Analytics, Developer's Advertising or Marketing                    | GA and Meta derive city/country from the IP address |

Not collected by these tools: precise location, contacts, purchases (Sporty
Coins have no cash value), health, browsing history.

### Google Play → Data safety (Android: Firebase + Meta SDK + TikTok SDK)

- Does the app collect or share user data: **Yes**. Encrypted in transit:
  **Yes**. Users can request deletion: **Yes** (`https://www.sportystocks.com/delete-account`).
- Collection is **required** (no opt-out exists).
- Firebase is a service provider processing on our behalf, so its data counts
  as **collected**, not shared. Meta and TikTok use data for their own ad
  measurement, so data sent to them counts as **shared**. TikTok receives the
  same types already declared for Meta (App interactions, Device or other
  IDs), so the form's answers do not change.

| Category → type                        | Collected | Shared (Meta) | Purposes                                                                |
| -------------------------------------- | --------- | ------------- | ----------------------------------------------------------------------- |
| Personal info → User IDs               | Yes       | No            | App functionality, Analytics (crash reports carry the user ID)          |
| App activity → App interactions        | Yes       | Yes           | Analytics; shared for Advertising or marketing (installs/opens)         |
| App info and performance → Crash logs  | Yes       | No            | App functionality, Analytics                                            |
| App info and performance → Diagnostics | Yes       | No            | App functionality, Analytics                                            |
| Device or other IDs                    | Yes       | Yes           | Analytics; Advertising ID shared with Meta for Advertising or marketing |
| Location → Approximate location        | Yes       | No            | Analytics (derived from IP by Google Analytics)                         |

Play Console → App content → **Advertising ID: Yes**, uses Analytics and
Advertising or marketing (the Meta SDK reads it; `AD_ID` permission is not
blocked). This changed from "No" when the Meta SDK was added; any Android
build containing the Meta SDK needs this answer before review.

## TikTok ads

Android only, through `modules/tiktok-business` (a ~40-line Expo module over
TikTok's official SDK 1.7.1 from JitPack, plus the Play install referrer). Its
billing dependency is left out and in-app purchase tracking is off.

- Turning it on: after creating the TikTok ads account, register the Android
  app in TikTok Events Manager, then add `EXPO_PUBLIC_TIKTOK_APP_ID` (the app
  ID in Events Manager), `EXPO_PUBLIC_TIKTOK_TT_APP_ID` and
  `EXPO_PUBLIC_TIKTOK_APP_SECRET` to the `production` and `preview` env in
  `eas.json`. A push to master publishes them over the air; no store build.
  The secret is meant to ship in the client per TikTok's SDK design.
- Automatic: InstallApp, LaunchAPP and 2-day retention.
- From `trackEvent` (`src/lib/tiktok.ts`): `sign_up` → Registration, `login` →
  Login, `trade_buy` → SpendCredits. No parameters, user IDs or amounts.
- Verify: TikTok Events Manager → the app → Test events, using a build with
  `__DEV__` (debug mode logs to Logcat under `TikTok`).

Daily-share reveal records `daily_share_revealed` with only the sport name. This is a client reveal interaction (it may repeat after restarting before acknowledgement), not a grant counter, registration or first-trade conversion. Gifts use a server BONUS ledger entry and never fire `trade_buy` or `first_trade`.
