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

A dedicated account is provisioned and documented in
[native-test-account.md](native-test-account.md), with setup, safe runner and
ledger verification scripts. Additional accounts can be provisioned through the
normal account flow. Its email must begin with `sporty-e2e+`, `sporty-e2e.` or `sporty-e2e-`.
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

## Follow-up setup on 2026-10-06

Maestro CLI 2.11.0 is now installed locally through the official Homebrew tap.
The login shell uses the existing OpenJDK 21 and Android SDK. Maestro's own
`check-syntax` command passed all six YAML files. The `sporty-tablet-10` emulator
was booted as `emulator-5554`; a runner probe successfully launched the app and
verified visible Email and Password fields.

The emulator had an older 2.0.0/build 18 app: the guest smoke failed at its first
Search teams assertion because that binary opens the old sign-in screen. This
is evidence of an outdated fixture, not verification of the current app. A
fresh internal preview APK was built locally through EAS from commit `b06247e`:
`~/Downloads/sporty-stocks-preview-b06247e.apk` (2.0.0/build 23, 168 MiB).
The queued cloud build `8c30e711-dac6-4c7a-8862-b8742079be96` was canceled.
The APK's signature verifies, and its JavaScript bundle contains both trade
test IDs and the `first_trade` event. SHA-256:
`b7859da054e43bb633fa07bbdf00b31f220e1500e293279c04f53a33bac6a3b5`.

Installed on `emulator-5554`, both `signed-out-smoke.yaml` and
`auth-validation.yaml` passed every command. The old debug-signed build 18 had
to be removed before installing the fresh signed preview APK. The emulator was
configured to a phone-sized 1080 × 2400 display at 420 dpi. Firebase Analytics
debug mode was enabled to distinguish its test events from ordinary reporting.
The dedicated account session and guarded buy/sell flows have since passed too;
hosted ledger checks verify the round trip. All four authored native flows are
now device-verified on this APK. See native-test-account.md for replay commands
and results; native flow success does not verify Ads attribution.

The first local release attempt hit `OutOfMemoryError: Metaspace` with Expo's
512 MiB Gradle cap. The retry succeeded in 3m 12s with local-only JVM settings;
no generated Android files or app code were edited. Reproduce the local build
from `apps/mobile` in a new login terminal:

```sh
GRADLE_OPTS='-Dorg.gradle.jvmargs="-Xmx4g -XX:MaxMetaspaceSize=2g" -Dorg.gradle.workers.max=4' \
  npx eas-cli@latest build --platform android --profile preview --local \
  --non-interactive --output "$HOME/Downloads/sporty-stocks-preview.apk"
```

Native runner reports/screenshots stay in the ignored `maestro-results/`
directory. The temporary EAS build workspace was removed after verification.

## Social discovery preview — 2026-10-06

Run `node scripts/run-native-account-flow.mjs social` from the repo root using
the dedicated ignored credentials described in `docs/native-test-account.md`.
This read-only discovery flow signs in, restarts to load a downloaded preview
OTA, verifies Home movers and feed filters, follows View all to a player profile,
and opens a team holder's profile. It never submits a trade or changes follows.
Use the internal preview APK, not a production app with an older bundle.
Screenshots and credential-redacted artifacts remain in ignored `maestro-results`.

Home keeps the portfolio and chart, then shows up to three rising teams over
24 hours and five real trade highlights. Following narrows the feed; View all
opens up to 25 recent highlights. Trade highlights group repeated player/team/side
activity within a UTC hour, choosing the largest trade, then order newest first.
They cover the last 30 days and exclude the native QA account and blocked players.
The feed does not claim a lifetime-first milestone from cleaned trade history.

Team pages show up to five holders ordered by current shares, with position
value, average purchase price and unrealized gain percentage. Zero cost basis
shows an unavailable percentage. Guests can see the list; opening a profile
requires an account and preserves the destination through sign-in.

Verified on Android emulator-5554 with the internal preview APK and preview OTA
`25eab9a2-3bf9-44c9-a374-403efda5c48c`. The social-discovery flow passed all
commands; captures reviewed for Home and Dodgers holders. Evidence:
`maestro-results/social-discovery-1791327362071`. Production app publication
is separate; this change has only been sent to the preview channel.

### Shared team cards and compact holders

Home movers and Market trending both render `TeamHighlightCard`; the original
Market team-colored surface, white crest, change chip, coin price and team name
are shared in one component. Only the surrounding layout differs (horizontal
Home strip versus two equal Market columns). The holder section is now a compact
player list: value and return on the right; shares and average price below the
name. The native social flow also opens Market and follows a trending card to
its team page.

Verified with preview OTA `4bbe3d60-4cf1-49e1-8f20-f13365cdb0e9` on Android.
The social discovery flow passes, with visually reviewed Home and Market cards
and compact holder rows. Evidence: `maestro-results/social-discovery-1791327795689`.
Root/mobile types and lint, formatting and native YAML validation pass. Link
children use a single style object: Expo Router Slot does not support a child
style array, which can hide backgrounds in a production bundle despite passing
navigation checks.

### Latest scores and decreases

Home movers have Increases/Decreases controls, with three ranked teams per
direction. Market trending shows the largest increase and decrease in the
selected sport; if a direction has no movers it is omitted, never filled with
the opposite sign. Flat/invalid values and teams priced below 0.50 Sporty Coins
are excluded before ranking either direction. Exactly 0.50 remains eligible.

Both surfaces use the same card, including the latest available completed-game
result from the team's perspective (W/L/T, score, opponent, home/away and date).
Unavailable results remain explicit. `get_team_latest_results` batches at most
12 IDs, returns public sports fields only, and chooses the latest valid completed
game. Migration `20261006230622_create_team_latest_results.sql` is deployed;
anonymous results for 12 teams matched source games in read-only verification.
Empty/unknown/duplicate IDs and null/oversized requests were checked. Unit tests
cover both mover directions and home/away, zero, tied, missing and invalid scores.

Android social discovery passes on preview OTA
`f16217b3-33e8-4ac5-9a45-d345c5dc21dc`, including switching to Decreases and
back, both Market direction labels and card navigation. Captures visually checked
for latest results and compact holders. Evidence:
`maestro-results/social-discovery-1791328095012`. All 79 unit tests, root/mobile
types and lint, seven native YAML validations and diff checks pass. Preview only.

## Daily share reveal — 2026-10-07

`daily-share.yaml` covers the ready/revealed states, persistence across a process
restart before dismissal, View team navigation, and absence after acknowledgement.
Run `node scripts/run-native-account-flow.mjs daily` using the separate reward
fixture documented in [native-test-account.md](native-test-account.md). It requires
an unseen daily share and clears local app state on the disposable emulator.
Opening the app can grant the fixture's hosted daily reward. Once acknowledged,
wait for its next eligible day; do not reset the ledger to replay the flow.

All commands passed on Android preview OTA
`e7b86b42-7cd2-4e42-8eaf-ec7367a49412`, with ready, revealed and team screenshots
visually inspected. Eight native YAML files validate. The hosted daily-share
verifier additionally passed concurrent opens, same-day idempotency, cost basis,
existing holding merge, ledger reconciliation, trade isolation and access checks.
The SQL rollback fixture in `scripts/verify-game-layer.sql` was updated but not
executed because no direct database connection was configured; the hosted API
verification exercised the deployed reward implementation instead. Preview
publication does not publish the mobile change to production or verify Ads
attribution.
