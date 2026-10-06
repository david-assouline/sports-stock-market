# Test suite

Run commands from the repository root. Use Node.js 22 or newer and `npm ci`.

```sh
npm run test:check        # unit tests, native YAML validation, root types and lint
npx playwright install chromium firefox webkit
npm run test:smoke        # fast public-page and API guard checks
npm run test:e2e          # desktop Chromium and mobile Chrome journeys
npm run test:e2e:all      # smoke plus Chromium, mobile Chrome, Firefox and WebKit
```

Playwright builds and starts the production website at `http://127.0.0.1:3100`.
It loads `.env.local`; the website needs its public Supabase URL and publishable
key. Alternatively set `E2E_BASE_URL` to test an already-running deployment.
Guest tests perform public reads and anonymous/invalid request checks; they
submit no authenticated mutations. The sign-in failure scenario intercepts
the provider response so it never attempts a real login.

## Coverage

| Layer                                  | Coverage                                                                                                                                                                                                                                                                                                                                         |
| -------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Unit, 74 cases                         | Auth callback/session routing, invite parsing, validation, analytics privacy and first-trade migration safeguards, query recovery, trade submission gates/RPC results, remaining cost basis/P&L, portfolio allocation/chart integrity, pricing normalization and persistence failures, payout pagination/idempotency/retry and safety boundaries |
| Smoke, 21 cases                        | Public pages/assets, robots policy, mobile endpoint authentication and malformed input, protected cron endpoints                                                                                                                                                                                                                                 |
| Browser E2E, 14 journeys per browser   | Learning → Android download, sport navigation, FAQ, mobile menu/overflow, search metadata, account deletion instructions, admin redirects, OAuth callback errors, sign-in validation and provider-error retryability                                                                                                                             |
| Native Android, 4 flows plus 2 helpers | Guest launch, signup validation, dedicated-account login/session restore/sign-out, opt-in one-share buy/sell with visible holding and ledger confirmation                                                                                                                                                                                        |

Unit tests exercise actual modules with isolated external boundaries and no
ambient credentials. They require no hosted database, emulator or local
Supabase. Native gameplay instructions and account safeguards are in
[mobile-testing.md](mobile-testing.md).

This covers core invariants and critical website journeys; it is not complete
coverage of every screen or integration. Real OAuth, email delivery, fresh-account
onboarding/referrals, destructive account deletion, native device behavior and
Firebase/Google Ads event ingestion remain separate integration checks. UI
tests alone cannot prove conversion delivery or attribution.

## CI and debugging

`.github/workflows/tests.yml` runs unit/structural checks, website and mobile
types/lint, and all browser projects on pull requests, master pushes and manual
runs. Browser CI uses the existing public app connection from mobile production
configuration; no service-role credential is provided. It builds the production
website, retains failure traces/screenshots/video, and uploads reports for seven
days. Native device execution is not enabled without a preview APK/device and
dedicated test account.

```sh
npm run test:e2e:ui
npx playwright show-report
npx playwright show-trace test-results/path-to-failed-test/trace.zip
cd apps/mobile && npx tsc --noEmit && npx expo lint
```

Git and ESLint ignore generated `playwright-report/`, `test-results*/` and
`maestro-results/`. Test sources and configuration stay versioned.

## Verification on 2026-10-06

- 74 unit tests pass; six native YAML files pass structural validation.
- 63 browser checks pass: 21 smoke and 14 journeys each in desktop Chromium,
  mobile Chrome and WebKit against a production build.
- Root and mobile TypeScript/lint checks pass.
- Firefox is configured in Linux CI but could not run locally: it exits before
  loading a page with `Could not find profile folder`. This matches an upstream
  [Playwright macOS launch issue](https://github.com/microsoft/playwright/issues/42768).
  CI execution has not yet been observed.
- Native flows have not run on a device: Maestro and an installed matching APK
  are unavailable, and no device/emulator is attached. YAML validation is not
  evidence of successful device execution.

The pricing regression tests revealed ignored Supabase persistence errors.
The service now reports failed reads/writes, excludes failed updates from the
count and continues other teams. History and price updates remain separate
writes: a failed update can leave a history snapshot, but it cannot be reported
as a successful price update.

### Later native verification on 2026-10-06

Maestro 2.11.0 was installed, and all six flow files also passed its own syntax
parser. A fresh signed preview APK was built locally through EAS and installed
on the emulator. Both guest smoke and signup validation flows passed on that
APK. Dedicated-account session and buy/sell journeys have since passed, with hosted
ledger/holding and first-trade-flag verification. All four authored native flows
now pass on this APK. See native-test-account.md. Firebase/Ads delivery remains
a separate unverified integration. See mobile-testing.md for the APK identity, build command
and JVM memory fix.
