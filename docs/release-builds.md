# Release builds

## Configuration

Run EAS commands from `apps/mobile`. Production profile uses store distribution and production services; Expo config generates native projects. iOS: `com.sportystocks.app`, version 2.0.0, build 3 (iPad enabled). Android: `com.sportystocks.twa`, version 2.0.0, version code 18 (previous root Android version code 15). Confirm no newer uploaded store build before submission.

The repository-root `.easignore` scopes the upload to the mobile app and shared brand source. Generated native directories, private credentials, local environments and unrelated website/root Android files are excluded. Do not replace the existing Android upload key with a generated one.

## 2026-10-02 checkpoint

- Mobile TypeScript and lint pass; Expo Doctor 21/21 checks pass.
- Production Hermes bundles and source maps exported for iOS/Android: `/tmp/sporty-release-bundles-20261002`. These are bundle-preflight outputs, not signed store binaries, and must not be treated as matching future EAS binaries unless built identically. Retain exact build-generated maps for release crash investigation.
- Firebase crash capture, native symbolication and recovery verified separately in `docs/crash-reporting.md`. Signed release archive symbol verification remains pending.
- Owner confirmed deployed feedback works.
- Owner authenticated EAS. Project created/linked as `@scoresyncinc/sporty-stocks`, ID `d70a00ab-5c99-4623-869d-15a003ee2eb1`: https://expo.dev/accounts/scoresyncinc/projects/sporty-stocks
- Actual EAS archive inspected at `/tmp/sporty-release-archive-final-20261002`: 96 files; mobile Firebase config, source and shared brand included; private/local data excluded. Initial archive-rule failure was corrected before proceeding.
- EAS generated an Android key during initial non-interactive build setup despite freeze-credentials. Build `43ec0ca0-162b-4d63-8d3b-d3e161736cbb` canceled; this key must be replaced with the existing Play upload keystore before building.
- iOS build setup failed because distribution certificate/provisioning credentials are not configured in this project. Owner requested to configure both platforms using EAS credentials; no passwords or keystore uploads handled by agent.
- Local Apple Distribution identity exists for ScoreSync; installed store provisioning profile belongs to HockeySync, not Sporty Stocks. No Android upload keystore located in the checked app/Desktop/Downloads locations.
- No signed IPA or AAB exists for this release yet. No store submission or publishing performed.

## Resume

Owner configures production signing using `npx eas-cli@latest credentials --platform ios` and `npx eas-cli@latest credentials --platform android` from `apps/mobile`. Replace the newly generated Android key with the existing Play upload key; use the ScoreSync Apple team for iOS. Then run `npx eas-cli@latest build --platform all --profile production`. Any Apple credential entry and Android keystore upload is performed by the owner. Do not use auto-submit. Verify artifact signatures, app identifiers, versions, release crash symbol upload and download locations after builds succeed.

## Production builds started — 2026-10-02

Owner confirmed both platforms’ credentials configured. EAS accepted Android keystore configuration `Build Credentials Ahp6tJ2GE5` and iOS ScoreSync team `L9UYUXGN93`, distribution certificate expiring 2027-09-09, active provisioning profile `CU5N6Z2K4V`. Apple server validation was skipped by the non-interactive invocation; final artifact inspection remains required.

- Android: https://expo.dev/accounts/scoresyncinc/projects/sporty-stocks/builds/133fd197-9026-4239-97ac-96661e949361
- iOS: https://expo.dev/accounts/scoresyncinc/projects/sporty-stocks/builds/275e0cc6-08be-4546-b34c-0ac06042de8d

Command: `npx eas-cli@latest build --platform all --profile production --non-interactive --freeze-credentials --no-wait`. Validated source archive size: 426 KB. No auto-submit. iOS currently lacks `ITSAppUsesNonExemptEncryption`, so export-compliance questions remain in App Store Connect before testing.

## Verified iOS artifact

EAS iOS build `275e0cc6-08be-4546-b34c-0ac06042de8d` finished successfully. Local artifact: `backups/releases/2026-10-02/SportyStocks-2.0.0-1.ipa` (24.0 MB). `codesign --verify --deep --strict` passes. Embedded App Store profile matches ScoreSync team `L9UYUXGN93` and `com.sportystocks.app`; debugging is disabled. Apple sign-in and both associated domains are in the signed entitlements. Version 2.0.0/build 1, minimum iOS 16.4, scene manifest/Firebase config/release JavaScript and privacy manifests included.

Xcode logs confirm dSYM generation and successful Crashlytics build-phase validation. Firebase independently shows release UUID `1D4D0510-101A-347D-A37B-8C8B13F83153` Uploaded/processed, matching `dwarfdump` on the IPA executable. Screenshot: `/tmp/sporty-release-symbols-verified.png`. Physical release-device execution remains unverified; no store submission performed.

## Android queue checkpoint

Build `133fd197-9026-4239-97ac-96661e949361` remains accepted/queued in the Expo Free Tier queue. Dashboard reports current queue wait approximately 38.3 minutes; no compilation failure. A local completion watcher is running: after EAS finishes it downloads `backups/releases/2026-10-02/SportyStocks-2.0.0-16.aab`, verifies the JAR signature and Google bundletool structure, checks package/version/debugging, and saves `android-verification.txt`. This output is pending, not a completed/verified AAB yet. No store submission.

## White icon replacement and Play preparation — 2026-10-03

Original upload key restored by owner. Android build fbe54d57-4917-4352-8237-c1496c842d72 (2.0.0/16) accepted by Play, verified SHA-1 45:09:96:9D:CD:03:CA:06:B7:A9:5E:B8:B3:A9:EE:D4:AC:D7:21:40, target SDK 36, debugging disabled. This artifact is superseded by the requested white icon and removal of unused advertising permissions. Do not submit it.

- Android 17 (77618549-c976-4112-9ec9-c56df5e466f3) canceled before completion.
- Replacement Android 18: https://expo.dev/accounts/scoresyncinc/projects/sporty-stocks/builds/4c4ea36f-9e18-4a12-b95a-89d76d599530 — compiling; watcher downloads and validates signature, bundle, package/version and absence of the three advertising permissions before upload. Expected output backups/releases/2026-10-03/SportyStocks-2.0.0-18-white-icon.aab.
- Replacement iOS 2: https://expo.dev/accounts/scoresyncinc/projects/sporty-stocks/builds/51f0971a-776e-4ee7-bd2b-b3bc08e2ffa2 — queued, not yet verified.

White icons exported directly from the original green vector by scripts/generate-mobile-icons.mjs. Mobile TypeScript and git diff whitespace checks pass. Store listing copy, five screenshots, feature graphic and white store icon saved. Data safety expanded for Firebase/profile/feedback collection; account-deletion URL corrected. Owner-authorized reviewer credentials saved without disclosing password. App remains unpublished; review submission waits for verified Android 18. Managed publishing cannot be enabled while unpublished.

Current Ads and Advertising ID declarations remain No. Adding ads later requires revisiting these declarations, SDK permissions, data safety and applicable consent before shipping that update.

## Android 18 verified and uploaded — 2026-10-03

Build 4c4ea36f-9e18-4a12-b95a-89d76d599530 finished. Artifact backups/releases/2026-10-03/SportyStocks-2.0.0-18-white-icon.aab (84.1 MB), SHA256 99b384361b15a7cbadaa5b25752fc42fb9bab1f999c61dc4f3b4b248114ec55d. Original Play certificate verified; bundletool validation passes; com.sportystocks.twa, version 2.0.0 (18), debugging disabled. All three blocked advertising permissions absent in packaged manifest. Packaged launcher icon visually inspected: original green logo on white.

Superseded production release 16 removed from pending publishing changes (uploaded artifact remains in library); replacement release prepared with 18 and the approved release notes. Play currently optimizing upload; review submission is not complete yet.

## Play review submission completed — 2026-10-03

Replacement Android 18 accepted and saved as production 2.0.0. Advertising-ID blocker cleared. Submitted all 12 pending release/listing/data-safety changes; Google Play displays Changes in review while final automated quick checks finish (up to 13 minutes shown). Reviewer access and Advertising ID declaration included in review context. No changes remain to manually submit at this checkpoint.

App availability verified Unpublished. Keep this setting until 2.0.0 approval, then re-enable. Existing users may receive the approved update; new users cannot find/install while unpublished. Managed publishing remains unavailable while unpublished. Nonblocking warnings: 26 non-phone devices lose compatibility, zero phones lost; optional R8 deobfuscation file absent (minification off). Native symbols attached.

Proof: docs/store-listing/play-review-submitted.png, docs/store-listing/play-unpublished.png. No commit/push; no iOS submission.

## Over-the-air updates (EAS Update) — added 2026-10-04

Builds from iOS 4 and Android 19 on include `expo-updates`. Each launch checks the build's channel (`production` or `preview`, set per profile in `eas.json`) and applies a downloaded JS update on the next launch. Builds made before this (iOS 1–3, Android 16–18) can never receive updates.

- **Automatic:** every push to `master` that touches `apps/mobile/` or `packages/brand/` publishes to the `production` channel (`.github/workflows/app-update.yml`), after mobile tsc and lint pass. A push to master means the change is ready for players. Needs the `EXPO_TOKEN` repository secret. It can also be run from the Actions tab (Run workflow).
- Manual publish (same thing, from your machine): `npm run update:production -- --message "what changed"` from `apps/mobile`, after mobile tsc and lint pass. The script passes the profile's `EXPO_PUBLIC_*` values from `eas.json`, because `eas update` does not read a profile's `env` and the app throws on launch without them.
- `apps/mobile/fingerprint.config.js` keeps release-only edits out of the fingerprint: build numbers, `.gitignore`, package.json scripts and `eas.json`. Before it existed, bumping the iOS build number or editing submit settings silently cut every installed build off from updates (iOS 4 and Android 20 can never receive one).
- `runtimeVersion` uses the `fingerprint` policy, so any native change (new native package, permissions, app.json native config, SDK upgrade) gives a new runtime version. Updates only reach builds with a matching fingerprint, which means those changes still need a store build.
- Updates must still follow App Review rules: no changing the app's primary purpose over the air.

## Meta SDK for Android install ads — added 2026-10-04

`react-native-fbsdk-next` is linked on Android only, so Reels app-install campaigns can measure and optimize for installs. `apps/mobile/plugins/with-meta-sdk-android.js` applies only the Android half of the package's config plugin (auto-init, automatic app events, advertiser ID collection, no Facebook Login activities), and `expo.autolinking.ios.exclude` in `apps/mobile/package.json` keeps the native module out of iOS. iOS gets no Meta code, no SKAdNetwork IDs and no tracking prompt, so the App Store "no tracking" answer still holds. No JavaScript imports the SDK.

- The Meta App ID and client token go in the plugin's options in `app.json`. While they are empty, Android builds still succeed with a warning, but the SDK stays inert and reports nothing.
- `com.google.android.gms.permission.AD_ID` is no longer blocked, so Meta can attribute installs. Before an Android build with this goes to Play: set the Play Console Advertising ID declaration to Yes (advertising/marketing, analytics) and update Data safety for device identifiers and app interactions shared with Meta. The two ADSERVICES permissions stay blocked. Firebase still has ad ID collection off (`firebase.json`).
- Linking the package changes the fingerprint runtime version on both platforms (the whole Expo config is hashed). An iOS build made before this commit will not receive OTA updates published after it, so build iOS from this commit or later before submitting.
