# Google Analytics

Current event catalogue, verification steps and store answers: `docs/analytics.md`. This page is the setup history.

## Current status

Firebase is enabled on the existing Google Cloud project `sportystocks`. Google Analytics account `294141140` contains the new property `557174592` (`sportystocks`). Registered streams:

- Sporty Stocks iOS: `15951932489`, bundle `com.sportystocks.app`.
- Sporty Stocks Android: `15952110113`, package `com.sportystocks.twa`.

The verified client configuration files are in `apps/mobile/firebase/`. They are client app identifiers/configuration, not service-account credentials. Do not add private service-account keys here.

The website still uses its existing GA4 property via `NEXT_PUBLIC_GA_MEASUREMENT_ID`. It has not been moved to this new mobile property.

Native SDK modules are installed and Expo plugins configure Firebase through CocoaPods with static linkage, no iOS advertising ID support. `firebase.json` disables advertising identifiers, personalized advertising and automatic native screen reporting. Screen names come from an allowlist; successful login, onboarding and trades emit bounded events. Analytics failures cannot reject those actions. No user ID, email, username, portfolio quantity, balance or auth URL is sent by custom instrumentation.

Both app registrations and their GA4 integration were verified in the Firebase console. The iOS development binary compiled and installed successfully. Native logs confirm Analytics collection is enabled. GA4 DebugView received the simulator screen_view event; its firebase_screen parameter was verified as home and non_personalized_ads as 1. Live login/onboarding/trade events and Android delivery remain unverified. Mobile typecheck/lint, the identifier-sanitization tests and an iOS production bundle export pass. The website privacy policy now documents mobile Analytics; store disclosure forms still need updating before release.

## Required registrations

Enable Google Analytics in the chosen Firebase project and register:

- Apple bundle ID: `com.sportystocks.app`; download `GoogleService-Info.plist`.
- Android package: `com.sportystocks.twa`; download `google-services.json`.

Use the registered configuration with React Native Firebase's Expo config plugins. A new development binary is required. Keep Supabase authentication and database services unchanged.

## Event scope

Track screen views using a fixed screen-name allowlist. Do not send raw paths, callback URLs, query strings, invite codes, emails, usernames, passwords, session tokens, or free-form errors.

The full event catalogue (sign-up/login, onboarding, My team, trades, invites, share cards, challenges and badges) is in `docs/analytics.md`. Keep sport, action type and share type as bounded categorical properties. Do not report a cancelled share as an invite accepted or referral completed. Failed or cancelled trades must never emit a successful trade event.

Disable advertising identifier collection and personalized advertising. Update the privacy policy and store data disclosures to describe the actual SDK collection before release. Keep development traffic separate from production reporting.

## Verification

After registration, install the supported native SDK through `expo install`, configure Expo plugins and rebuild. Verify a screen view and one successful action in Firebase Analytics DebugView, then check that no sensitive parameters are included. Type checking and bundling alone do not prove Analytics delivery.
