# Native Android tests

The app uses Expo SDK 57 and React Native 0.86. Maestro drives the installed
native app, covering behavior that website browser tests and pure unit tests
cannot exercise. It needs a matching native binary, not Expo Go: Firebase and
the other custom native modules are not bundled in Expo Go.

| Flow                      | Checks                                                                                                                                                     | Required account                                     |
| ------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------- |
| `signed-out-smoke.yaml`   | Clean guest launch, empty search, profile account gate, return to Market                                                                                   | None                                                 |
| `auth-validation.yaml`    | Malformed email and short password keep signup disabled; no signup submitted                                                                               | None                                                 |
| `session-navigation.yaml` | Email login, expected profile identity, tab navigation, session restored across two process restarts, sign-out survives relaunch                           | Dedicated confirmed, onboarded test account          |
| `trade-round-trip.yaml`   | Empty holding cannot sell, quantity steppers, one-share buy, visible buy ledger entry, one owned share, sell result and ledger entry, no remaining holding | Dedicated test account plus explicit mutation opt-in |

The smoke flows call `launchApp.clearState`, clearing the selected app's local
session and cached state. Use a disposable emulator, not the owner's phone.
They do not submit signup, email-reset, referral, feedback, or trade requests.
Authenticated runs can update last login and game rewards simply by opening
the app; they are therefore restricted to dedicated accounts too.

## Local setup

Install Maestro using its [official installation guide](https://docs.maestro.dev/get-started/installing-maestro).
Start a disposable Android emulator and install a verified APK containing this
checkout's JavaScript and native dependencies. Run `adb devices -l` to confirm
the intended emulator before clearing app state. An existing compatible preview
APK is suitable; a production AAB alone is not directly installable. This test
setup does not create or submit a store build.

From the repository root:

```sh
node apps/mobile/.maestro/validate.mjs
maestro test --test-output-dir maestro-results apps/mobile/.maestro/signed-out-smoke.yaml
maestro test --test-output-dir maestro-results apps/mobile/.maestro/auth-validation.yaml
```

The validator checks YAML structure, command names, subflow paths and guards.
It does not replace the Maestro parser or device execution.

## Dedicated-account tests

Provision a separate confirmed, onboarded account through the normal account
flow. Its email must begin with `sporty-e2e+`, `sporty-e2e.` or `sporty-e2e-`.
Never reuse the owner, customer, or shared store reviewer account. Provide its
exact public username; login verifies that identity before navigation/trading.
Keep credentials in a local ignored environment file or your secret manager.
Maestro [reads shell variables prefixed with `MAESTRO_`](https://docs.maestro.dev/maestro-flows/flow-control-and-logic/parameters-and-constants),
so credentials need not appear in command arguments or committed YAML.

Required shell variables for session tests:

```text
MAESTRO_E2E_EMAIL
MAESTRO_E2E_PASSWORD
MAESTRO_E2E_USERNAME
```

Then run:

```sh
maestro test --test-output-dir maestro-results apps/mobile/.maestro/session-navigation.yaml
```

For trading, select an active, unlocked team priced at or above the buy minimum.
The dedicated account must have enough Sporty Coins for one share and **no
holding in that team**. Confirm those conditions before the run. Provide:

```text
MAESTRO_E2E_TEAM_ID             team UUID
MAESTRO_E2E_TEAM_NAME           full team name used in the app
MAESTRO_E2E_ALLOW_MUTATIONS     dedicated-account-only
```

```sh
maestro test --test-output-dir maestro-results apps/mobile/.maestro/trade-round-trip.yaml
```

The backend is hosted; the current production APK points at the live project.
Trading is opt-in and changes the dedicated account's ledger/balance/activation
flag and game rewards. The buy and sell do not erase each other from history;
price movement means the ending balance need not match its starting balance.
No database reset, automatic top-up, cleanup, or repeated order submission is
performed. If an order fails or its outcome is unknown, stop and inspect Activity
before running again. A failed run may leave the one-share position open.

Do not run the entire `.maestro` directory as a default smoke command: that
includes guarded credential-dependent and mutating flows. CI should select the
two named smoke files; account/trade jobs should be explicit manual opt-ins.
Maestro screenshots and reports can contain credentials, identifiers and game
state; keep `maestro-results/` local or access restricted. The root gitignore
excludes that directory.

## What remains a separate assertion

UI flows verify gameplay, session restore and visible ledger/holding results.
They do not prove Firebase upload, Ads attribution, lifetime-first event
delivery, exact ledger row counts, or crash symbolication. Verify events on a
dedicated debug device in Firebase DebugView; suppress debug/developer traffic
from acquisition reporting. Database invariants and duplicate submission logic
are covered by the unit suite. Inspect actual fresh-account `first_trade` and
`sign_up` delivery separately; a reused account cannot generate lifetime-first
events again.

For hosted native CI later, Expo documents an [EAS Maestro workflow](https://docs.expo.dev/eas/workflows/examples/e2e-tests/).
Use a dedicated preview channel and review its backend environment before
enabling credential-dependent jobs; do not let testing publish production OTA
updates or trigger store builds/submissions.

## Verification status on 2026-10-06

Six flow files passed structural validation. Existing Android build 23 was
previously inspected, but its production AAB is not an installed test APK and
does not contain the new test IDs until updated. Android platform-tools and two
tablet AVDs are installed. `adb devices -l` reported no attached devices, and
Maestro CLI is not installed. Native flows have **not been executed**; their
selector behavior and complete device journeys remain unverified. No store
build, emulator installation, test-account creation or trade was performed for
this suite.
