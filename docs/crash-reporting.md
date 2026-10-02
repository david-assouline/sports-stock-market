# Mobile crash reporting

Firebase Crashlytics uses the existing `sportystocks` project and registered iOS/Android apps. React Native Firebase 26.4.0 matches the installed App and Analytics modules. Expo config adds the Crashlytics plugin and static iOS linkage; CocoaPods adds its symbol-upload build phase. A new native binary is required; this cannot be delivered by a JavaScript-only update or Expo Go.

Native crashes are automatically captured. Initializing the SDK through screen context also installs its unhandled JavaScript and promise-rejection handlers. Handler chaining remains enabled so React Native's development error UI and fatal-error behavior remain intact; unhandled fatal JS failures may produce both JS and native issues. Caught render failures use the root Expo Router ErrorBoundary, report a nonfatal diagnostic, and display a provider-independent recovery screen. Retry remounts the UI; it never submits a trade automatically.

Custom context contains only fixed screen names. No user ID, email, username, balance, shares, auth links or invite codes are attached. Handled render diagnostics replace the arbitrary error message and strip stack URL query strings. Automatic native/uncaught JS diagnostics include technical error messages and stacks; these are not a blanket guarantee of sanitized third-party error content. Do not add credentials or player data to error messages or logs.

Collection defaults on in release builds, off in development. Test collection was enabled with a temporary native debug setting only for simulator verification; the final source and installed development build restore `crashlytics_debug_enabled: false`. Website privacy disclosure includes crash diagnostics; publish it and update Apple App Privacy / Google Play Data Safety for diagnostics and installation identifiers before releasing.

Verification: force a native test crash with the debugger detached, then relaunch for upload. Verify the issue in Firebase and readable native frames. Remove temporary test code before exporting release JavaScript. Android device verification remains skipped at the user's request. Validate symbol upload again for the signed release archive. Crashlytics does not automatically symbolicate minified Hermes JavaScript; retain the matching release bundle/source maps for JS investigation.

References: https://rnfirebase.io/crashlytics/usage and https://firebase.google.com/docs/crashlytics/ios/test-implementation

## Verified on 2026-10-02

- Native simulator crash received by Firebase; its initial unprocessed event required UUID E9D3F444-C661-301D-842C-8E1A7E353268. Debug-dylib symbols uploaded successfully; final native frame inspection remains pending backend processing.
- Two sanitized “Screen rendering failed” nonfatal events appeared in the dashboard. Development's error overlay prevented direct inspection/tapping of the recovery screen; user confirmation remains pending.
- Native SDK logs confirmed completed report submissions.
- Final mobile lint/types, web types/targeted lint, four diagnostic/screen tests, iOS production export and native build passed. All injected test triggers were removed.
- Release build settings: `DEBUG_INFORMATION_FORMAT = dwarf-with-dsym`, `ENABLE_USER_SCRIPT_SANDBOXING = NO`; generated project includes RNFB Crashlytics symbol-upload phase. Signed archive verification is still required.
