# Account release checks

Implemented on 2026-10-01: password recovery, confirmation callbacks/resend, username onboarding and built-in avatar/profile editing. Hosted migration `20261001195441_add_player_onboarding_and_avatar_profiles.sql` is applied.

## Verified

- `node --test scripts/auth-links.test.mjs`: eleven callback/parser/navigation tests, including PKCE `sb_flow_id`, duplicate deliveries, recovery discrimination and sanitized errors.
- `supabase db query --linked --file scripts/verify-accounts.sql`: signup ignores untrusted profile/balance metadata; initial balance is 1,000 SC; onboarding is pending; username/avatar validation and case-insensitive uniqueness hold; direct username/balance writes fail; own profile and public avatars are correctly scoped. All writes roll back.
- `supabase db query --linked --file scripts/verify-social.sql`: social regressions pass; fixtures roll back.
- Mobile and web typechecks, mobile and web lint pass.
- Local iPhone 18 Pro development build compiles and installs as `com.sportystocks.app`. The initial binary crashed before JavaScript on iOS 27; `expo-build-properties` `ios.enableSceneSupport` now regenerates the supported native scene setup. Generated iOS files remain ignored. The native build required CocoaPods, which Expo installed through Homebrew.

## Remaining hands-on checks (deferred by owner)

The owner chose to skip the remaining account checks on 2026-10-01. They remain unverified, rather than passed. Google and Apple simulator sign-in, Google session restoration, password reset, email sign-in/onboarding, profile persistence and password-length feedback were confirmed in the session; details follow below.

Desktop simulator control currently times out. The replacement binary was observed at the native sign-in screen and its process remained running without a new crash report. The first-run developer-menu guide can be dismissed with Continue. The simulator is running the development app. Provider credentials and new passwords must be entered by the owner.

1. **Google:** choose Continue with Google, complete provider authentication, and verify the callback returns to onboarding for a new player or Home for an established player. Cancel and retry once. Cold-launch afterwards and verify session restoration.
2. **Apple:** choose Continue with Apple and complete authentication. Check onboarding, sign-out and return login. The simulator offers limited Apple testing; a successful physical-device login is still required before release.
3. **Confirmation:** create a fresh email account with an inbox the owner controls. Open its confirmation email on the same device, choose a unique username and avatar, and verify Home starts at 1,000 SC. Resend once; an expired/used link must show an actionable error. Existing confirmed accounts should not have their confirmation state changed for this test.
4. **Password reset:** request through Forgot password on the app, open the email on that same device, set a new password, then sign in with it. While recovery is pending, try reopening the app: gameplay must remain behind the reset gate. Verify cancel signs out. A cross-device PKCE link should explain how to request a fresh link from this app.
5. **Profile:** change username and avatar; check own profile, public profile, search, follows and leaderboard podium. Try a taken username with different capitalization and an invalid username; game balances and holdings must remain unchanged.
6. **Android:** repeat confirmation/reset and Google login on a development build. Device network access and Android SDK/build prerequisites need verification.

A single recovery-email request was accepted by Supabase for the owner's confirmed test inbox. That request used the supported implicit callback to exercise incoming-link handling independently of a locally stored PKCE verifier. Inbox receipt, opening and password replacement remain unverified; the in-app PKCE request/return flow must also pass. No confirmation email was sent for the already-confirmed account.

## Local development

From `apps/mobile`:

```sh
npx expo start --dev-client
npx expo run:ios --device 'iPhone 18 Pro' --no-bundler
```

EAS profiles `development` and `development-simulator` are prepared. EAS CLI is not signed in; cloud builds require the owner's login. The local simulator build does not require EAS login.

Callbacks use `sportystocks://auth/callback` in the development/store app and the Expo callback form in Expo Go. Both are already allow-listed in hosted Supabase. Never log callback URLs, which can contain session credentials. Recovery sessions sign out after saving a password; they cannot access normal gameplay routes beforehand. Valid legacy handles remain onboarded; invalid legacy handles need replacement on their next login without losing their game data.

## iOS 27 scene lifecycle

Expo SDK 57 keeps its older application lifecycle by default. Xcode 27/iOS 27 requires the scene lifecycle, so the source config enables `expo-build-properties` → `ios.enableSceneSupport: true`. Regenerate with `npx expo prebuild --platform ios --clean` from **apps/mobile**, then rebuild. Do not edit the ignored native AppDelegate/Info.plist by hand. Expo 57.0.26 and the installed compatible build-properties plugin provide the backport; remove this opt-in when an eventual SDK upgrade makes it redundant.

Reference: [Expo scene lifecycle migration](https://github.com/expo/fyi/blob/main/ios-scene-lifecycle.md#staying-on-sdk-57-with-xcode-27).

Scene-fix verification: rebuilt with zero native errors, installed and cold-launched the replacement binary; screenshot `/tmp/sporty-scene-fixed.png` shows the sign-in screen behind Expo’s first-run guide. The app process remained running and the newest crash report was still the pre-fix report. Google/Apple completion remains pending.

Google verification (2026-10-01, 4:23 p.m. Toronto): the owner completed authentication in the native simulator build. The callback returned to Home with 1,000 SC. Hosted Supabase confirmed a Google identity, a fresh sign-in timestamp, and an onboarded profile. Cancellation/retry and physical Android-device checks remain pending.

Google session restoration also verified: terminated and relaunched `com.sportystocks.app`; the app returned to Home signed in with the same 1,000 SC balance.

Apple verification (2026-10-01, 4:27 p.m. Toronto): owner completed native Apple authentication; Home loaded with 1,000 SC. Hosted Supabase confirms an Apple identity and fresh sign-in on an onboarded profile. A physical iPhone test remains required before release.

Password-reset verification (2026-10-01): owner found the message in Junk and reported successful completion of the reset/new-password sign-in flow. This confirms delivery and the simulator round trip by owner report. The recovery-gate restart/cancel edge cases remain separate checks.

Confirmation-link QA: the owner first opened the alias confirmation link on the laptop, then saw a used/expired error on the simulator. Hosted account is confirmed; no completed sign-in yet. The callback exit previously targeted protected `/` and left the player stuck. Fixed to choose explicit auth-state destinations, with Go to sign in for signed-out players. Nine auth regression tests, mobile typecheck and lint pass; touch-driven exit/new-account password login still needs owner verification.

Fresh-account verification (2026-10-01, 4:43 p.m. Toronto): owner completed sign-in after the callback exit fix. Hosted account is confirmed, recently signed in, onboarded as kingace, and has 1,000 SC. This verifies confirmation on the laptop followed by password sign-in/onboarding in the simulator. Direct confirmation-link auto sign-in opened first on the simulator remains unverified. Profile editing/persistence was owner-confirmed separately.

Successful callback audit: confirmation now waits for the matching session in AuthProvider and chooses onboarding, profile retry or Home according to the loaded account. Recovery waits for the recovery guard. Callback errors/results are keyed to the current link so a later link does not inherit an old error. Eleven auth regressions, mobile typecheck and lint pass. This strengthens navigation coverage; it does not substitute for opening a fresh confirmation first on the simulator.

Android preparation: existing SDK 36, NDK 27.1 and Homebrew OpenJDK 21 are available. Generated only the ignored `apps/mobile/android` project and started `app:assembleDebug` for arm64. Root `android/` changes are unrelated and untouched. USB device connection, installation and provider QA remain pending.

Android compile verification: `app:assembleDebug -PreactNativeArchitectures=arm64-v8a` succeeded in 4m 9s (515 tasks), producing `apps/mobile/android/app/build/outputs/apk/debug/app-debug.apk`. Dependency deprecation warnings remain. This is an unsigned-for-release development build, not a store upload. Owner deferred Android device testing; no installation or provider test was performed.
