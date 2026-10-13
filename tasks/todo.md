## Social layout refinement — 2026-10-06

Trending floor follow-up: shared mover selection now excludes current prices below 0.50 Sporty Coins before ranking both directions on Home and Market. Exact 0.50 is included. Rule recorded in AGENTS.md; regression coverage checks 0.49/0.50 and limit ordering. All 80 unit tests and root/mobile types/lint pass; diff check passes. This follow-up has not been published to an app channel or committed.

Acceptance: Home movers and Market trending use one shared card component with the existing Market appearance. Team holders use compact player rows with position value/gain trailing and shares/average purchase price secondary. Preserve data, ranking, links, empty/error behavior and theme.

- [x] Extract/reuse the existing Market trending card and refine holder rows.
- [x] Run mobile/root type and lint checks; inspect Android preview and replay social discovery.
- [x] Record results and captures.

Results: Home movers and Market trending reuse TeamHighlightCard with the original team-colored design. Holders now use compact ranking rows. Root/mobile types and lint, formatting, diff checks and seven native YAML validations pass. Android social discovery passes, including Market card navigation; screenshots visually verified after fixing Expo Link child style-array forwarding. Evidence: maestro-results/social-discovery-1791327795689. Corrected preview OTA 4bbe3d60-4cf1-49e1-8f20-f13365cdb0e9 published to preview only. No production app update, commit or push.

## Social Home and team holders — 2026-10-06

Acceptance: Home preserves portfolio/chart, adds three positive daily movers and a five-entry real trade feed with For you/Following and View all; no competition card. Every team shows up to five largest current holders with shares, position value, average purchase price and unrealized return, linking to public gameplay profiles. Respect blocks, exclude QA accounts, use hosted migration-first reads, show honest loading/error/empty states. No commit/push or production app publication requested.

- [x] Implement and deploy bounded social read RPCs.
- [x] Build Home movers/feed and team top-five UI.
- [x] Verify hosted reads, unit invariants, mobile/root types and lint, and visual/native paths.
- [x] Record results and remaining limitations.

Results: migration 20261006225038 deployed to hosted Supabase. Home now shows three positive 24-hour movers immediately below the chart, then five real grouped trade highlights with For you/Following and View all (up to 25). Team pages show top five current holders, shares, position value, average purchase price and gain %. Public gameplay fields only; bilateral blocks and native QA accounts excluded. Hosted RPC permissions, actual reads, following, caps, ordering and position arithmetic verified; positive blocked-viewer behavior reviewed in SQL rather than mutated for testing. 76 unit tests, root/mobile types and lint, seven native YAML validations and Maestro parser pass. Android social-discovery device flow passes across filters, full feed, player links and holder links; screenshots visually checked. Native tests submitted no new trades or follows. Preview OTA 25eab9a2-3bf9-44c9-a374-403efda5c48c published to preview only, runtime 3fc0228c5fd94ed74128ffd736835c5a151e2f7b. No production app update, commit or push. Rollback app surfaces by removing new components/routes; reads are additive, no data migration/reset.

## Dedicated native test account — 2026-10-06

Acceptance: create a separate pre-confirmed native QA account, onboard through normal authenticated RPC, keep password in ignored owner-only local credentials, document identity and replay commands, run session and one-share trade flows and verify hosted ledger/holding outcomes. Preserve shared review/customer accounts. No resets or schema changes.

- [x] Provision guarded account and private credentials.
- [x] Run native session and trade flows; diagnose failures.
- [x] Verify ledger/holding state and document results.

Results: created sporty-e2e+android@sportystocks.com / sporty_e2e_android (41701e2a-f3de-4469-bc4d-f74ee58a2a03), pre-confirmed with native_e2e admin marker and onboarded through authenticated RPC. Private .env.maestro.local is ignored and mode 0600. Session and one-share Dodgers round-trip flows pass after fixing reward-modal ordering and Maestro regex brace interpolation. Hosted ledger: exactly one BUY and SELL at 24.82, no holdings, first-trade flag true, five rows and reconciled 1,080 Sporty Coins including normal bonuses. Seventy-four unit tests, YAML/parser checks and root/mobile types/lint pass. Retained artifacts contain no password. Reusable guarded provisioning/runner/read-only verification and docs/native-test-account.md added. No shared/customer account resets, schema changes, commits or pushes.

## Fresh Android preview APK — 2026-10-06

Acceptance: build current committed app as an internal preview APK, install it on the disposable emulator, and run account-free native smoke/validation flows. No store submission or production OTA; no real account mutations. Record build identity and actual execution outcomes.

- [x] Validate app and request EAS preview build 8c30e711-dac6-4c7a-8862-b8742079be96 (commit b06247e, internal preview, version 2.0.0/build 23).
- [x] Build locally through EAS, verify APK signature/content, and install on emulator; cancel queued cloud build.
- [x] Run native guest/auth validation and investigate failures.
- [x] Record APK link and native verification results.

Results: EAS local preview build succeeded (3m 12s Gradle) after raising local JVM heap to 4 GiB, Metaspace to 2 GiB and limiting workers to four. Fresh APK is ~/Downloads/sporty-stocks-preview-b06247e.apk, version 2.0.0/build 23, 168 MiB, signature verified and latest trade test IDs/first_trade present. Installed on emulator-5554; signed-out smoke and auth-validation flows both passed. Cloud build 8c30e711-dac6-4c7a-8862-b8742079be96 canceled while queued. No account mutations, store submissions, production OTA, commits or pushes. Temporary local EAS workspace removed; screenshots/logs are ignored.

## Automated test suite — 2026-10-06

Acceptance: repeatable unit, smoke and E2E commands; cover website guest journeys and mobile gameplay/auth invariants, with native device flows; CI runs verified checks and retains failure artifacts. Tests must avoid real player writes and use dedicated accounts for opt-in native trading. Document actual coverage and execution limitations.

- [x] Audit and implement unit, website E2E/smoke, and native mobile flows.
- [x] Integrate scripts, browser configuration and CI.
- [x] Run tests, investigate failures and verify type/lint/build.
- [x] Document coverage, execution and remaining device limitations.

Results: 74 unit tests and six native YAML structural checks pass. Production website build and 63 browser checks pass (21 smoke + 14 journeys each in Chromium, mobile Chrome and WebKit). Root and mobile types/lint pass. CI configured for these checks and Firefox; CI not yet run. Local Firefox cannot launch due profile-folder error consistent with upstream macOS protection issue. Native Maestro journeys are authored but not device-verified: no Maestro, matching installed APK or attached device. Regression testing found ignored pricing persistence errors; fixed and guarded failed reads/history/update/insert counts and batch status. Generated artifacts are ignored by Git/ESLint. See docs/testing.md and docs/mobile-testing.md. New test work has not been committed or pushed.

## Android Google Ads launch — 2026-10-06

Acceptance: Canada-only Android install campaign; CAD 50/day and CAD 350 initial test limit approved by owner. Verify package, production tracking, GA4/Firebase/Ads links, primary install conversion and secondary gameplay conversions. Publish only once launch prerequisites and spending controls are verified. Preserve unrelated work; no commit/push authorized.

- [x] Audit app events, production release and Ads/Analytics account setup.
- [x] Implement server-backed first_trade and publish Android OTA; regression/type/lint verification passed.
- [ ] In progress: verify actual Android event ingestion after owner trade/restart (GA4 Realtime currently empty).
- [x] Configure GA4/Ads link and primary Play installs plus secondary registration/first_trade/first_open/legacy trade events; prepare 5 headlines, 5 descriptions, 13 image variants.
- [x] Publish and verify enabled/pending campaign 24331651360: Canada presence, English, CAD50/day, Oct7–9 inclusive; view-through optimization off.

Results: campaign24331651360 published/enabled, pending scheduled October7 start. GA4/Ads linked; Play installs primary, registration/first_trade/first_open/legacy trade secondary. Android OTA production published; hosted durable first-trade migrations applied. Fourteen regression tests and root/mobile type/lint checks passed. Actual Android ingestion remains unverified; owner trade/restart yielded empty Realtime within the normal batching window. Launch evidence and config: docs/google-ads-launch/launch-2026-10-06.md. No commit/push.

# Brand redesign + native app — "Home Colors+" (brand book v1.0)

## Pre-launch activity cleanup — 2026-10-06

Acceptance: remove player activity before 2026-10-01 00:00 America/Toronto
(04:00 UTC), preserve accounts, current balances/holdings and post-launch rows.

- [x] Confirm account retention and inventory affected tables.
- [x] Back up affected rows and preservation baselines; apply date-filtered deletes.
- [x] Verify zero pre-launch activity and unchanged preserved records.

Notes: 580 transactions, 13 portfolio snapshots, 15 feedback entries and 4
referral invitations predate launch. Other player activity tables have no
pre-launch rows. Market reference data and settlement idempotency records are
outside the player-activity cleanup. No schema changes or migrations needed.

Results: deleted the 612 inventoried rows through the hosted Supabase client
using backed-up IDs and the cutoff together. Paginated reads and exact delete
counts verified all planned rows were removed. Deep comparisons verified 215
post-launch transactions, 1,027 snapshots, 1 feedback entry, all 172 profiles,
13 holdings and 40 game rewards unchanged; all 193 Auth account IDs retained.
Backup and verification: `backups/prelaunch-cleanup-2026-10-06/2026-10-06T14-43-28.395Z/`.
No application code/schema changed; no build needed. No commit or push.

## Status — 2026-10-04 (current; supersedes the open checklists below)

The sections further down are the dated work log. Their unchecked boxes are
not maintained; this list is the source of truth for what's left.

### Shipped / live

- iOS 2.0.0 build 5 and Android 2.0.0 build 21 submitted for review (2026-10-04);
  Android 20 is live on Play. Builds 5/21 carry the release-proof fingerprint
  (`apps/mobile/fingerprint.config.js`), so OTA updates reach them.
- OTA updates publish automatically on every app push to master
  (`.github/workflows/app-update.yml`, `EXPO_TOKEN` set and verified).
- Light store screenshots (Play phone, iPhone, iPad) uploaded to both stores;
  homepage hero shows the Your teams screen.
- Social (follows, profiles, invites, share cards, Day/Week/Month boards),
  game layer (streaks, challenges, badges), My team in onboarding, team crests
  with verified colors, under-0.50 sell-only rule, brand restyle across the app.
- Capacitor wrapper removed (root android/, ios/, capacitor deps, codemagic).
- Analytics + crash reporting finished in code (see `docs/analytics.md`).

### Owner actions (accounts / consoles)

- [x] Android developer verification: `com.sportystocks.twa` registered (Mar 4).
- [x] Play Advertising ID = Yes; Data safety matches `docs/analytics.md` (sent for
      review 2026-10-04); App Store privacy labels published 2026-10-04.
- [ ] Watch App Review (iOS 5) and Play review (Android 21); respond to any rejection.
- [ ] Real App Store URL in `src/lib/config/app-links.ts` once iOS is live.
- [x] Supabase Auth redirect allow-list: `com.sportystocks.twa://auth/callback` removed (2026-10-04).
- [ ] Decide: consent / opt-out for analytics (EU), and whether dev builds may
      report to the production Firebase property.
- [x] GA4: event parameters registered as custom dimensions, `quantity` as a metric (2026-10-04).

### Device verification (needs a real phone)

- [ ] Apple and Google sign-in, email confirmation link, invite universal links,
      native share sheet / share cards.
- [ ] Firebase DebugView: every event in `docs/analytics.md` on iOS and Android;
      a release-build crash shows in Crashlytics with user id + breadcrumbs.

### Engineering — next

- [x] Social & sign-in polish (audit 2026-10-04): shared TextField/Button; keyboard
      Next/Go flow + show-password on sign-in/forgot/reset/username; Ranks "your
      rank" hero + row avatars; player profile Report/Block into a "…" menu;
      forgot-password sent-state dead end; Google button busy state; drop non-sport
      avatar emoji (⭐ 🔥 🏁).
- [x] Icon framing (matches HockeySync) and light-only launch screen: shipped in
      iOS build 6 and Android build 22 (2026-10-05).
- [ ] TikTok ads (2026-10-05): Android module + events done (`modules/tiktok-business`,
      `src/lib/tiktok.ts`, docs/analytics.md "TikTok ads"). Next: Android store build 22
      (fingerprint changed; iOS unchanged), then owner registers TikTok ads + Events
      Manager app, then IDs into eas.json env (OTA). Not compiled locally (no JDK);
      EAS build is the first compile.
- [ ] Push notifications (price moves, game starting, streak at risk, payouts).
- [ ] Shop: tables + atomic purchase RPC, leaderboard adds back spend, equip/render
      cosmetics, final catalogue (Shop shows "Coming soon" today).
- [ ] Offline / stale-data pass on device (airplane mode, account switch mid-load).

Source of truth: Design canvas https://claude.ai/artifact/PP8fypPC9eLCk9oxpZzK9L
(pages: Directions · Brand Book · Navigation & Shop). Audit: `tasks/redesign-audit.md`.
Branch: `redesign/brand-book`. No commits unless asked.

## Decisions (2026-10-01)

- Brand: direction #6 "Home Colors+", kept as is.
- Currency: **Sporty Coins (SC)**. Never $, USD, dollars, cash.
- Theme: light first, dark via toggle.
- Game layer (streaks, weekly challenges, badges): build for real.
- **Shop**: redeem SC for prizes; placeholder prizes/prices for now.
- **Platform pivot**: logged-in experience moves to a React Native app (iOS first, then Play Store).
  Web stays for marketing + SEO only. shadcn sidebar / logged-in web shell to be retired.
- Review: phase by phase.

## Decided (2026-10-01, later)

- Bottom bar: **B floating pill**. Framework: **Expo (React Native)**, SDK 57. **One repo**.
- Layout: website stays at repo root (no Vercel change); `apps/mobile` (own npm project, not a
  workspace, to keep Expo's React separate from Next's) + `packages/brand` (zero-dep TS source).
- Shop: redemptions do **not** lower leaderboard value; **no** per-player limit. **Cosmetic, in-app items only**
  for now (frames, name flair, effects, themes); no physical prizes, so no shipping or contest rules needed.

- Sign-in: Apple + Google + email. Streak day = opening the app. Starting balance **1,000 SC** (new players);
  game rewards small relative to that. Owner has Apple Developer + Google Play accounts and the Android upload key.
- Website may break during the migration (no active users); logged-in web features are being retired.

- Fresh start: every existing player reset to 1,000 SC (holdings + snapshots cleared, history kept).
- Logged-in web app deleted now (owner request), before app parity.

## Still open (2026-10-01 — superseded by Status above)

- [ ] Rebuild in the app on RPCs: follow/unfollow, referral bonus crediting
- [ ] Supabase dashboard config for app sign-in: Apple provider (bundle id client id), Google provider,
      redirect URL `sportystocks://auth/callback`; then a development build (Apple/Google don't run in Expo Go)
- [ ] App Store URL in `src/lib/config/app-links.ts` (placeholder)
- [x] Account deletion: `/delete-account` page (Play "Delete account URL"), in-app Profile → Delete account,
      `POST /api/account/delete` (Bearer token) → `delete_user_account()` (tested in rollback). Needs a website
      deploy before the app's button works in production.
- [x] Test account: `scripts/seed-test-account.ts` + `docs/test-account.md` (owner runs `--execute`)
- [x] Remove the Capacitor wrapper (`android/`, `ios/`, capacitor deps, capacitor-* components, codemagic.yaml); removed 2026-10-04
- [ ] iOS bundle id (placeholder `com.sportystocks.app`); Android keeps `com.sportystocks.twa` to update the existing Play listing (needs the existing upload key)

## Phases (revised)

1. Shared foundations: tokens package (colors, type, radii), coin glyph, formatCoins, team-color contrast helper
2. Backend for mobile: trade/redeem RPCs, auth flows, API surface that replaces server actions
3. Expo app shell: navigation (chosen bar), theming, fonts, auth
4. Core screens: Home, Market, Team, Trade sheet, Ranks, Profile
5. Shop + redemptions (DB + UI)
6. Game layer: spec → migrations → services → UI
7. Website: marketing pages restyled, $ copy sweep, logged-in routes removed/redirected to app stores
8. Store readiness: icons, screenshots, privacy labels, review notes (play money, contest rules)

## Results

### App shell (2026-10-01)

- `packages/brand`: tokens (light/dark palettes, radii, type scale), `formatCoins`/`coinsLabel`/`formatPercent`,
  `accessibleTeamColor` (4.5:1 vs white), logo path data.
- `apps/mobile`: Expo Router; floating-pill tab bar (`expo-router/ui` custom tabs, haptics, spring layout);
  Onest + Martian Mono; light-first theme with persisted dark toggle (Profile → Appearance); `<Coin>`/`<Coins>`;
  `TeamTile`, `LineChart`, `TeamRow`, cards/chips/segmented; Home, Market, Shop, Ranks, Profile on mock data.
- Root web config: `apps/` and `packages/` excluded from web tsconfig + ESLint.
- Verified: `npx tsc --noEmit` ✓, `npx expo lint` ✓, `expo-doctor` 21/21 ✓, web `type-check:once` ✓,
  iOS bundle builds in Expo Go (1900 modules, no errors). Visual check pending simulator access.

### Backend security + cleanup (2026-10-01) — pushed to hosted Supabase

- `20261001050527_create_trade_functions`: `execute_buy` / `execute_sell` (atomic, SECURITY DEFINER, row-locked
  balance, all prior rules incl. off-season block via new `sport_settings` table, SC wording), `format_sc()`,
  new-player balance 1,000. Website `trade.ts` now calls the RPCs.
- `20261001051040_delete_sportytest_bot_accounts`: removed 1,000 `@sportytest.local` bots (+1,434 holdings,
  12,233 transactions, 106,590 snapshots), cleaned follower arrays, re-ranked. Backup: `backups/bots-2026-10-01/` (git-ignored).
- `20261001051041_update_rls_lock_down_direct_writes`: users can no longer write balance/holdings/transactions/
  snapshots; profile columns only (username, email_notifications, theme, last_login_at).
- Verified in rolled-back transactions as a real user: buy/sell math, all error paths, writes to balance/holdings/
  transactions blocked, username edit + RPC trade allowed. 0 bots, 0 orphans, 168 users ranked 1–164.
- `20261001054040_update_users_fresh_start_balances`: 168 players → 1,000 SC; holdings/snapshots cleared;
  "Fresh start" transaction each. Backup `backups/fresh-start-2026-10-01/`. (`…053612_…_1000` was applied empty.)
- `20261001054258_create_app_read_functions`: `get_market()` (124 teams, 24h change, 7-day sparkline in one call),
  `get_team_history()`, `get_leaderboard()` (live value, usernames only); dropped "view all profiles" (email leak).

### App on real data (2026-10-01)

- Supabase client (expo-sqlite storage, PKCE), AuthProvider, `Stack.Protected` sign-in gate; email sign-in/up live,
  Apple + Google wired (need dashboard config + dev build). Home/Market/Ranks/Profile/Shop balance on live data;
  new team page (team-tinted) and trade form-sheet calling `execute_buy`/`execute_sell`. Game layer + prizes still placeholders.
- Verified: mobile tsc ✓ lint ✓; sign-in screen renders on iPhone 18 Pro sim. Signed-in flows not yet exercised on device.

### Web app retired (2026-10-01)

- Deleted routes: dashboard, market, portfolio, leaderboard, settings, account, onboarding, offline, sign-up, actions.
- Deleted 23 logged-in components + 41 unused shadcn primitives incl. the sidebar system.
- Kept: marketing/SEO pages, teams pages (now app CTA instead of trading), sign-in + admin, auth callback, cron APIs.
- `/app` download page; retired URLs redirect there (next.config); sitemap/robots updated.
- Verified: web type-check ✓, lint ✓, `npm run build` ✓.

### Website restyled to the brand book (2026-10-01)

- Foundations: brand tokens in `globals.css`, Onest + Martian Mono, ink 44px buttons (no green variant),
  borderless cards, mono/gain/loss/trophy chips, square team tiles, `<Coins>` web glyph, `SiteHeader`,
  `GetAppButtons` (App Store / Google Play badges). `@sporty/brand` aliased into the web app.
- Owner decisions: website uses the **dark (graphite) theme**; homepage example team is the **Montréal Canadiens**.
- Pages (3 parallel agents): landing + footer + ticker; about/how-to-play/learn/contact/privacy/terms/app/
  delete-account/sign-in/admin; glossary/compare/teams + glossary-terms.ts + llms.txt. All $ copy → SC
  (1,000 SC start, 100 SC payout); fake live-activity feed removed; team pages tinted in team color.
- Also: emails + season-payout descriptions in SC; removed Capacitor `android-native` head script
  (caused a hydration mismatch); zoom no longer blocked.
- Verified: type-check ✓, eslint ✓, `npm run build` ✓; visually checked home (desktop + mobile), team page
  (MTL), glossary, compare/nhl in the browser.

## Pre-launch backlog (2026-10-01 — superseded by Status above)

Owner decision: no store release until all of this is done, including Apple + Google sign-in.
(Temporary hiding of streak/challenge/badges/Google in the app is uncommitted; restore as each ships.)

### 1. Sign-in & account

Account completion slice (2026-10-01):

- [x] Implement one callback handler for PKCE, email confirmation and recovery; keep recovery sessions on the password screen.
- [x] Add server-validated unique usernames, onboarding completion and profile editing.
- [ ] In progress: provider/email device QA. Development build and iOS 27 scene startup fixed and cold launch verified; user performs authentication.
- [ ] Verify authentication edge cases, database permissions and simulator screens; document device results separately.

Acceptance: email links return to the app, recovery cannot land in gameplay before password change, usernames are 3–20 characters and unique ignoring case, account edits cannot alter balances, returning players retain their data, and sign-in cancellation/errors are recoverable. Real-device provider tests remain uncompleted until a device sign-in is observed.

- [x] Google sign-in configured: Supabase Google provider on, redirect URLs `sportystocks://auth/callback` + `exp://**/--/auth/callback` added, app gate removed (2026-10-01)
- [x] Google sign-in: owner completed login in the iPhone development simulator; callback returned to Home, Google identity and recent login verified in hosted Supabase
- [ ] Google sign-in: physical Android/device verification and cancellation/retry checks
- [x] Sign in with Apple configured: App ID `com.sportystocks.app` with the capability, Supabase Apple
      provider on (client ID = bundle ID), `usesAppleSignIn` + plugin in app.json (2026-10-01)
- [x] Sign in with Apple: owner completed authentication in the native iPhone simulator build; Apple identity and return to Home verified
- [ ] Sign in with Apple: physical iPhone verification
- [x] Forgot password / reset flow: owner confirmed email delivery, app return, password replacement and successful sign-in in the simulator
- [x] Fresh-account email confirmation, password sign-in and username onboarding verified; cross-device consumed-link exit repaired
- [ ] Fresh confirmation link direct return into the simulator (open first on that device) and resend QA
- [x] Onboarding: unique username (3–20 chars, no "@"), built-in avatar and starting balance
- [x] Edit profile (username, built-in avatar), validated through authenticated RPC

### 2. Game layer (trophy yellow)

- [x] Daily streak: server-recorded app opens, owner-selected local calendar, current/best streak and at-risk state
- [x] Weekly participation challenges: definitions, durable progress and local Monday rollover; completed past weeks remain claimable without a cron
- [x] Badges: first trade, 7/30-day streak, diamond hands, four sports and championship payout; rank badge deferred in this participation-focused release
- [x] SC rewards: 5 daily / 25 challenge / 50 badge, exactly once as BONUS transactions
- [x] Reward, badge, season payout and portfolio-high celebrations with success haptics

### 3. Shop (cosmetic only — deferred)

Owner decision (2026-10-02): skip Shop implementation for this release. Keep the tab as a clear Coming soon screen; no placeholder catalogue or prices. The unchecked items below are future work, not launch blockers.

- [ ] Tables (shop_items, user_items), purchase RPC (atomic, SECURITY DEFINER)
- [ ] Leaderboard adds back coins spent in the Shop (purchases must not lower rank)
- [ ] Equip/unequip; render frames, name flair, effects, themes in the app
- [ ] Final catalogue + prices (placeholders today)

### 4. Social & growth (in progress, 2026-10-01)

Owner decisions: one-way follow (no approval); invites = share link + code, plus optional email;
both players get 100 SC after the invited player's first trade; profiles show rank, return %,
total value, SC balance, share quantities, position values, cost basis and recent trade amounts;
all gameplay figures are public (owner clarification, 2026-10-01). Discovery via username search, leaderboard taps and
invite-link auto-follow; boards Day / Week / Month (+ All time), ranked by gain % in the period;
share cards for my position (team page), my rank, and a profitable sell.

- [x] DB: follows table (RLS self-writes), invite codes + referrals table, first-buy bonus trigger,
      get_leaderboard(period, scope), get_player_profile, search_players, get_follow_list,
      redeem_referral_code, get_my_referral; verified as real users in a rolled-back transaction
- [ ] App: Ranks periods + Following filter + search, player profile, follow lists, invite card,
      invite code at sign-up, deep links /i/CODE, share cards
- [ ] Website: /i/[code] invite page, email invite API (rate limited), apple-app-site-association
- [ ] Verify end to end on the simulator; universal links need a dev build

Audit checkpoint (2026-10-01): public profiles now expose every gameplay amount,
including balance, shares, current price, position value, average/total cost, and
recent trade quantities/prices/amounts. Hosted migration applied. The hosted
`scripts/verify-social.sql` regression suite passes with authenticated roles and
rolled-back fixtures; mobile TypeScript and lint pass. Home, Ranks, Invite and
Profile render in the simulator. Share-sheet interaction, email delivery and
universal links still need end-to-end verification before release.

### 5. Core app gaps

Investing completion (2026-10-01):

- [x] Persist executed sale/settlement cost basis; recover verifiable post-reset sales; add bounded public game-ledger reads and cumulative P&L.
- [x] Build paginated history and season-result screens, portfolio realized P&L, and team next-game card.
- [x] Verify database accounting/permissions/pagination and simulator rendering; run typechecks, lint and build.

Acceptance: sale/settlement profits exclude deposits/rewards, unknown historical basis is explicitly unavailable, history paginates without losing same-time entries, upcoming games use real schedule data with freshness labels, and settlements display earned SC and retired shares without triggering payouts from the app.

- [x] Trade history screen (transactions), position detail and team-specific activity
- [x] Next game + last reported score on team pages, with freshness labels (daily sync; not a realtime score feed)
- [x] Season-payout result in-app (recorded winners, earned SC, retired shares and P&L)

Investing results (2026-10-01): authenticated public gameplay RPCs expose paginated history, realized totals and season results. Sale basis is persisted at execution; post-reset history is replayed only when remaining quantities/cost reconcile. Realized totals include sales and season settlements (owner-confirmed), exclude rewards/deposits, and default to the fresh start/account creation. Pre-reset history remains visible with unavailable P&L where basis is not verified. Each player's settlement now credits balance, records cost/P&L and deletes only settled holdings in one transaction; failed runs retain their identity for retries. Migrations applied to hosted Supabase. `verify-investing.sql` and `verify-social.sql` pass with rollback; three service tests include 1,001-player pagination and safe retries; mobile/web typechecks, both lints and web production build pass. Activity, season winners and next-game cards render with real data in the iOS simulator. Touch-driven detail expansion/pull-to-refresh and Android device testing remain part of release QA. No actual season payout was run.

- [ ] Push notifications (expo-notifications): price moves, game starting, streak at risk, payouts
- [ ] Offline / error states pass; empty states pass; dark-mode pass
- [ ] Analytics + crash reporting (e.g. PostHog + Sentry), privacy-label impact — code done 2026-10-04 (Firebase Analytics event catalogue, Crashlytics user ID + recovery breadcrumbs, website GA production-only; `docs/analytics.md`). Open: DebugView check of each event on iOS + Android, store forms per `docs/analytics.md`

### 6. Release engineering

- [ ] Development builds (EAS) for iOS + Android; device testing both platforms
- [ ] Android emulator/device run (needs Android SDK emulator + Java, or a physical device)
- [ ] iOS: bundle id + App Store Connect record; Android: keep com.sportystocks.twa, sign with existing upload key
- [ ] Universal links / Android App Links (assetlinks.json exists for the TWA; update fingerprints)
- [x] Remove Capacitor wrapper (`android/`, capacitor deps, capacitor-* components) after the native app ships
- [ ] Store listings + ASO (title, descriptions, screenshots, feature graphic) for both stores
- [ ] Play Console: data safety, app access (test account), content rating, target audience (under-13 check)
- [ ] App Store: privacy nutrition labels, review notes, demo account

### P&L visibility — 2026-10-01

- [x] Evaluate existing Home, position details and profiles: owned rows incorrectly emphasize daily team change rather than cost-basis performance.
- [x] Add shared unrealized P&L calculation and display in SC and percent on Home, owned rows, team detail, own profile and public profiles.
- [x] Verify gains, losses, zero and zero-cost cases; typecheck/lint; inspect simulator layout.
- [x] Show estimated realized P&L before a sale and executed P&L after every sale, including loss/flat outcomes.

Results: shared pure calculation uses remaining total cost, weighted portfolio percentage and no percentage for zero basis. Three Node regression tests pass; mobile/web typechecks and mobile lint pass. Home renders against real holdings in the iOS simulator. Persisted realized P&L and activity history were subsequently completed in the investing slice above.

Acceptance: open-position P&L = market value minus remaining cost basis; percent uses remaining cost basis, zero cost shows no percentage; cash/rewards are excluded; daily market change remains distinct.

### 7. Website

- [x] Copy says "all major sports" (no league names; sport emoji labels); AI-look/busy audit done
- [x] Implement the approved Home v2 board (phone frame + Market shot, Try-it demo)
- [x] Fake social proof removed (sample trades/leaderboard cards deleted, 2026-10-01)
- [x] Real public leaderboard on the site via a bounded RPC
- [ ] App Store URL once listed; official store badge artwork

Account results (2026-10-01): implemented confirmation/resend, reset/recovery navigation, onboarding and built-in avatars/profile editing. Hosted migration applied; account and social rollback checks pass; six callback tests pass; mobile/web typechecks and lint pass. iPhone simulator development build compiled and installed. Desktop control times out, so provider sign-in, inbox receipt and email/password round trips still require owner interaction. One recovery email request accepted for the authorized confirmed inbox. No confirmation state changed. See `docs/account-testing.md` for the release checklist; do not mark device authentication complete yet.

Native startup blocker: iOS 27 traps apps built with Xcode 27 without the scene lifecycle. SDK 57 provides it behind `expo-build-properties` `ios.enableSceneSupport`; enabling this in source configuration and regenerating only mobile iOS. Provider QA is paused until launch is verified.

Startup fix verified: SDK 57 scene support enabled through source config; mobile iOS regenerated and rebuilt. Replacement app reaches native sign-in and stays running without a new crash report. First-run developer menu remains for the owner to dismiss. Provider QA resumes; the earlier build-success statement alone was not evidence of startup.

Google sign-in verification (2026-10-01, 4:23 p.m. Toronto): owner completed provider login in the native iPhone simulator build. Home displays 1,000 SC; hosted Supabase confirms the Google identity and completed onboarding. No provider credentials were handled by the agent. Physical-device verification remains open.

Google session restoration also verified: terminated and relaunched `com.sportystocks.app`; the app returned to Home signed in with the same 1,000 SC balance.

Apple sign-in verification (2026-10-01, 4:27 p.m. Toronto): owner completed Apple authentication; native Home rendered with 1,000 SC. Hosted Supabase confirms an Apple identity and a fresh completed sign-in for the onboarded profile. Physical iPhone QA remains pending.

Password-reset QA (2026-10-01): owner found the reset email in Junk and confirmed the reset/new-password sign-in flow worked. Delivery and simulator round trip passed by owner report. Fresh-account confirmation, profile-edit UI verification and physical-device checks remain pending.

Confirmation callback bugfix (2026-10-01):

- [x] Route callback exits explicitly to sign-in, recovery, onboarding or Home; explain used/expired links.
- [x] Add navigation/error regressions; nine auth tests, mobile typecheck and lint pass.
- [x] Owner used the repaired callback exit and completed email sign-in/onboarding.
      Acceptance: a signed-out player can leave an invalid-link screen; already-confirmed players can sign in normally; recovery never exits into gameplay. Hosted new-account email is confirmed but first password sign-in remains pending.

Confirmation diagnosis: hosted alias account is already confirmed, without a completed sign-in. Owner reports first opening the link on the laptop, consistent with consuming confirmation before simulator login. Callback exits now choose an explicit accessible route; signed-out button is Go to sign in. Confirmation used/expired copy explains normal sign-in. No password or confirmation state was changed by the agent.

Fresh-account QA (2026-10-01, 4:43 p.m. Toronto): owner reports successful sign-in after callback-exit repair. Hosted alias account is confirmed, has a fresh sign-in, completed onboarding as kingace, and retains its 1,000 SC starting balance. Profile-edit persistence was also owner-confirmed earlier. Direct confirmation-link session return opened first in the simulator, cancellation/retry/recovery edge cases and physical-device QA remain separate checks.

### Continued account audit and Android build — 2026-10-01

Acceptance: successful callbacks wait for the matching auth session, route new players to onboarding and keep recovery sessions in password reset; Android development APK compiles before phone testing.

- [x] Fix successful callback navigation and add session/onboarding/recovery regressions.
- [x] Verify callback tests, mobile types and lint (11 auth regressions; 17 combined auth/P&L/payout tests).
- [x] Build Android development APK using existing SDK and Homebrew Java 21: Gradle succeeded in 4m 9s, 515 tasks. APK generated in ignored mobile native build output.
- [ ] Owner-assisted fresh confirmation opened first in simulator.
- [ ] Android physical-device QA deferred at owner request; retain compile check only.

Continued audit results: fixed success navigation to wait for its matching auth session and respect onboarding/recovery. Eleven auth regressions and 17 combined tests pass; mobile typecheck/lint and diff whitespace check pass. Android arm64 development APK compiled successfully with dependency deprecation warnings. Owner deferred Android physical-device testing; no phone installation performed. Direct fresh confirmation opened first in the simulator remains owner-assisted QA. No commit or push.

Password-length feedback: show the 8-character minimum directly below the create-account password field, remaining character count while short and a met state when valid. Sign-in keeps its existing password behavior. Verification: mobile typecheck/lint and whitespace check.

Owner decision (2026-10-01): skip remaining account hands-on checks for now, including direct fresh-confirmation auto-return, recovery restart/cancel, provider cancellation/retry and physical devices. Retain these as unverified. Password-length feedback owner-confirmed. Account implementation is ready to commit; verification is not equivalent to completing those device checks.

### Website v2 implementation — 2026-10-02

Acceptance: dark app-colored marketing pages; real Market screenshot framed as a phone; interactive simulated trade using current Dodgers price; anonymous leaderboard exposes public gameplay only; official store artwork and verified destinations; usable desktop/mobile layouts.

- [x] Implement hero, market phone capture and interactive demo.
- [x] Add bounded public leaderboard RPC and verify anonymous access/privacy.
- [ ] Replace handmade store badges; actual iOS listing pending owner URL.
- [x] Audit all public pages and fix clutter/copy/navigation defects.
- [x] Typecheck/lint/build and desktop/mobile browser verification.

Slogan approval (2026-10-02): “Your teams. Your portfolio.” applied to the homepage hero, footer and default/social metadata. No commit or push authorized.

### Social end-to-end verification — 2026-10-02

Acceptance: invite survives sign-in/onboarding, first eligible buy pays both players 100 SC exactly once, invalid/self/repeated codes fail safely, native shares open with the correct content, and public invite links resolve with valid app associations.

- [x] Audit referral/link/share paths and run hosted rollback regressions.
- [x] Fix discovered failures and add meaningful regression coverage.
- [ ] Verify simulator invite navigation and native share sheet, public landing and deployed association files.
- [x] Run mobile/web types and lint; document completed checks and concrete release gaps.

Social verification checkpoint: owner confirmed invite text/link and rank image share sheets. Live invite landing and deployed association files verified; hosted reward/eligibility/follow/email-limit fixtures pass with rollback. Exact link validation and share-error handling repaired. Authorized email accepted by provider; owner confirmed receipt and email → website → app round trip. Full fresh-account universal-link device path and position/sale cards remain unverified; see `docs/social-verification.md`.

Social email round trip (2026-10-02): owner confirmed the invite email’s website/app button opens Sporty Stocks. This verifies the custom-scheme fallback; direct HTTPS universal-link dispatch and fresh signup → first-buy payout remain distinct device checks.

### Game layer — 2026-10-02

Acceptance: server-authoritative daily opens and streaks; weekly challenges use real gameplay; rewards are atomic, exactly once and recorded as BONUS transactions; earned badges persist; app shows progress, reset time and celebrations without fake data. Owner choices: local calendar, 5 SC daily, 25 SC weekly challenges, 50 SC milestone badges; participation challenges.

- [x] Define reward/time boundaries and inspect existing accounting.
- [x] Add hosted migrations, RLS, idempotent rewards, challenge progress and badge rules.
- [x] Integrate foreground tracking, Home progress, achievement screen and celebrations.
- [x] Verify rollover/retries/reward accounting/permissions with rolled-back hosted fixtures; types/lint/iOS bundle and simulator review.

Game layer results: three hosted migrations applied. Server-owned local calendar, idempotent BONUS rewards, persistent weekly progress and six badges are live; Home/Profile/public badges/celebrations integrated. Rolled-back game/social/investing suites, 19 Node regressions, mobile/web types/lint and iOS production bundle pass. Owner confirmed the simulator progress screen and real daily reward. Physical haptics/dark/large-text/offline checks remain release QA. Details: `docs/game-layer.md`. No commit/push.

### Release polish — 2026-10-02

Acceptance: failures retain same-account data with a visible stale/error state; retry/reconnect works; offline actions never report success or replay trades; dark theme restores before first paint and key surfaces remain legible; analytics/crash reporting use a real configured service, redact credentials and have documented privacy implications.

- [ ] In progress: inspect UI/query/theme defects and discover real telemetry integrations.
- [ ] Implement retry/offline/stale/empty-state fixes and fatal screen recovery.
- [ ] Audit dark mode and persisted startup appearance.
- [ ] Provision/configure analytics and crash reporting; verify delivery or record required provider setup.
- [ ] Run meaningful regressions, mobile/web types and lint, production bundle and simulator review.

### Google Analytics — 2026-10-02

- [x] Inspect existing website tracking and native configuration. Website already loads GA4; mobile has no Firebase registration files.
- [x] Check Marketplace installation: Google Analytics is not offered by the installed Vercel CLI. Use the owner-requested Google provider directly through Firebase.
- [x] Resolve Firebase project and register iOS `com.sportystocks.app` / Android `com.sportystocks.twa` with Analytics enabled.
- [x] Install/configure the native Analytics SDK against the real registered apps; add sanitized screen and successful-action events.
- [x] Rebuild the iOS development app, verify screen delivery in Analytics DebugView, and update the website privacy policy.
- [ ] Release QA: verify successful-action events, Android delivery, and store data disclosure forms.
- [x] Preserve the deferred Shop catalogue at `apps/mobile/src/components/deferred/shop-preview.tsx`; live Shop remains Coming soon.

Analytics checkpoint: existing project `sportystocks` linked to GA4 property `557174592`; both native app streams verified and configuration downloaded. Native screen/login/onboarding/trade events implemented; identifier sanitization regressions pass. iOS native build succeeds; GA4 DebugView confirms screen_view with the sanitized home name and non_personalized_ads=1. Mobile/web types, mobile lint, privacy lint, two screen sanitization tests and the iOS production bundle pass. Action events and Android delivery remain release QA; store disclosure forms are pending.

### Loading, errors and trade recovery — 2026-10-02

Acceptance: failed reads retain only matching-account/query data, late responses never overwrite a new query, reads leave loading within a bounded time, visible errors provide retry, foreground return refetches focused reads. Trade taps submit once; transport failures explain unknown outcome and never automatically retry; post-trade refresh failure never reports a confirmed trade as failed.

- [x] Repair query lifecycle and regression-test stale data, races and account isolation.
- [x] Add retry/stale notices to core and investing/social screens.
- [x] Guard trade submission and ambiguous-result recovery.
- [x] Run mobile lint/types, focused regressions and iOS export; document device verification limits.
- [ ] Device QA: airplane mode after data load, restore connectivity and retry, account switch while reads are pending, and trade response loss.

Recovery results: query reducer preserves same-account/key data and ignores cancelled/late results; read timeout is 15 seconds; focused reads refresh on foreground return. Core/social/investing error surfaces offer Retry and stale notices. Trade submission has an immediate lock, explicit server rejection can be corrected, unknown outcomes route to Activity, and post-confirmation reward refresh is isolated. Six Node regressions, mobile types/lint and iOS export pass. Simulator native deep-link prompt prevents interactive offline verification; device QA remains pending. No connectivity listener or persistent offline cache was added: reconnect uses Retry or foreground/focus refetch. No commit/push.

### Dark theme and startup — 2026-10-02

Acceptance: restore the saved explicit light/dark choice before mounting app screens; failed theme reads fall back to light; native backgrounds/dialogs/keyboards match the app; inverted cards/buttons remain legible; team chart lines meet 3:1 on the screen background.

- [x] Gate startup on theme restoration and synchronize native appearance.
- [x] Audit active screen code; fix inverted-surface text/spinners, keyboard appearance and chart contrast.
- [x] Verify restore/error fallback and contrast regressions; mobile/web types, mobile lint and iOS export.
- [x] Simulator: explicit dark preference survives a full terminate/relaunch; Home capture inspected.
- [ ] Device QA: keyboard/dialog appearance and all-screen visual review; release-build splash timing.

Dark-theme results: screens mount only after saved preference/native appearance restoration; read/native startup failures have bounded fallbacks. Native root/gesture backgrounds, appearance and input keyboards follow the explicit choice. Invite card copy and sell spinner use onInk; team chart strokes are adjusted to 3:1 against the active canvas. Four theme/contrast regressions, mobile/web types, lint and iOS export pass. Owner selected Dark; cold launch reopened dark Home. See docs/dark-theme-audit.md for review scope and remaining device QA. No commit/push.

### Profile feedback — 2026-10-02

Acceptance: Profile opens a branded native feedback form; empty/oversized messages rejected; double taps submit once; successful submission stores feedback for the authenticated player and schedules the existing admin notification; failures retain the draft with clear retry guidance. No messages sent during automated checks.

- [x] Restore authenticated feedback endpoint using existing feedback table and notification.
- [x] Add native form and Profile entry with light/dark styling.
- [x] Verify validation, types/lint and endpoint unauthenticated rejection; document deployment requirement.

Feedback results: Profile → Send feedback opens native form (2,000-character limit). Authenticated /api/feedback persists the existing table and schedules the existing Resend notification via after(); submission UUIDs make identical retries safe, and a three-per-minute per-player check bounds normal use. Email HTML escapes message/profile content. Mobile/web types, mobile/targeted web lint and iOS export pass; local HTTP checks confirm 401 signed-out and 400 empty/oversized requests. No feedback row or email was created during tests. Native API_URL defaults to the production domain, so this new web endpoint needs deployment before live mobile submission; authenticated save/email round trip remains unverified. No commit/push.

## Crash reporting — 2026-10-02

Acceptance: native crashes and unhandled JS failures captured by Firebase; render failures offer recovery without exposing raw errors; no custom player identifiers; production build contains no test-crash trigger.

- [x] Review existing Firebase configuration and current SDK documentation.
- [x] Configure Crashlytics native plugins and reporting.
- [x] Add render recovery and technical diagnostic context.
- [x] Verify types/lint, native build and a delivered test crash.
- [x] Document privacy disclosure and release verification limits.

Crash reporting results: RNFirebase Crashlytics 26.4.0 added with Expo config and static linkage. Root recovery boundary reports sanitized nonfatal render errors; fixed screen/build context only. Simulator native crash received (Firebase initially displayed one unprocessed crash), debug-dylib symbols uploaded successfully. Firebase confirmed two “Screen rendering failed” nonfatal events; SDK logs confirmed completed submissions. Final mobile lint/types, web types/targeted privacy lint, four diagnostic/screen tests, iOS production export and native build passed. All temporary crash/render triggers removed and normal debug collection default restored.

Simulator crash QA completed below: readable Firebase native stack and actual recovery/retry verified. Android device testing skipped at user request. Publish privacy changes and include diagnostics in store disclosure. Signed archive symbol upload still requires verification.

## Finish crash QA — 2026-10-02

Acceptance: inspect a readable native crash in Firebase; drive a rendering failure → recovery → successful retry; remove QA controls and return simulator to normal app.

- [x] Inspect native processing and symbols.
- [x] Run controlled native crash and render recovery via Device Hub.
- [x] Remove QA code, verify normal app and document evidence.

Results: Firebase processed the controlled EXC_BAD_ACCESS and displays RNFBCrashlyticsModule.mm:90 with readable native bridge frames; matching dSYMs show Uploaded/processed. Nonfatal rendering events received. Device Hub verified recovery → Try again → Home with session and 1,005 Sporty Coins preserved. Temporary QA route removed, debug collection restored to false, normal simulator app rebuilt and relaunched. Mobile types/lint, four diagnostic/screen tests, production iOS export, native build and git diff --check passed. Proof and issue link documented in docs/crash-reporting.md. No commit/push; feedback deployment left to owner.

## Release builds — 2026-10-02

Acceptance: signed store-format iOS IPA and Android AAB using production services and existing app identifiers; verify signing, versions and crash symbol generation. No store submission or publishing. Feedback verified by owner.

- [x] Audit configuration, cloud authentication, existing signing and upload scope.
- [ ] Run release preflight and create production builds.
- [ ] Verify artifacts/signatures and record download locations and remaining store checks.

Release checkpoint: feedback confirmed working by owner. Mobile types/lint and Expo Doctor (21/21) pass. Production iOS/Android Hermes bundles and source maps exported to /tmp/sporty-release-bundles-20261002. EAS production explicitly targets store distribution/production environment. Repository-root .easignore includes mobile/shared brand, excludes credentials, local environments, generated native projects and unrelated website/root Android. Verified rules using the installed EAS ignore implementation. EAS CLI is signed out, so cloud build/archive inspection requires owner login. Mac has ScoreSync distribution identity but only a HockeySync provisioning profile; no Sporty Stocks store profile or Android upload keystore located. Signed IPA/AAB not produced yet. Owner asked to run EAS login; existing Android upload key must be reused, not replaced. No publishing or commit/push.

Release signing checkpoint: owner signed into EAS; app linked to @scoresyncinc/sporty-stocks (d70a00ab-5c99-4623-869d-15a003ee2eb1). Initial archive exclusions corrected; actual archive validated (96 files). Initial Android setup generated a new remote key despite freeze-credentials; queued build 43ec0ca0-162b-4d63-8d3b-d3e161736cbb canceled. Do not use that key for Play update. iOS credentials absent. Owner asked to configure production iOS signing and replace Android credentials with existing upload key using EAS CLI. IPA/AAB creation awaits that setup; no store submission.

Production build checkpoint: owner confirmed signing ready. Both EAS builds started with production profile and configured credentials. Android 133fd197-9026-4239-97ac-96661e949361, iOS 275e0cc6-08be-4546-b34c-0ac06042de8d. Archive 426 KB. Await compilation and artifact verification; no submission.

iOS production result: signed IPA built/downloaded (24 MB), codesign verification passes, ScoreSync App Store profile and Apple sign-in/domain entitlements correct, 2.0.0 (1), release scene/Firebase/JS/privacy manifests included. Firebase confirms matching release dSYM UUID 1D4D0510-101A-347D-A37B-8C8B13F83153 Uploaded/processed. Android production accepted but waiting in Expo free-tier queue (~38.3-minute queue estimate); completion watcher will download and verify AAB into ignored backups/releases/2026-10-02 and write android-verification.txt. Android artifact remains pending. No store submission or commit/push.

## Play Store update upload — 2026-10-02

Acceptance: upload verified 2.0.0 (16) AAB to the existing com.sportystocks.twa listing, prepare clear release notes, inspect Play validation and preserve rollout approval. Owner also requested re-enabling the unpublished app; asked whether to wait for 2.0.0 approval rather than expose old 1.10.

- [x] Locate existing listing and production release (previous build 15).
- [ ] Upload verified AAB, save production draft and inspect errors/warnings.
- [ ] Apply requested publication timing and record next review/rollout step.

Console app ID 4973026521923924814, developer 7618006090430394152. Production draft form open, name 2.0.0 and en-US notes prepared. Android compilation remains in progress. No public rollout or availability change performed yet.

## Store listing redesign — 2026-10-02

Acceptance: owner-approved title Sporty Stocks: Trade Teams, concise accurate English copy, fresh screenshots of the actual current app, matching feature graphic/icon, and a saved listing draft. Preserve unpublished state until 2.0.0 approval. No claims about live Shop, cash prizes, league affiliations or championship probabilities.

- [ ] Audit existing listing and capture current app screens.
- [ ] Build and visually verify store assets and copy against Play requirements.
- [ ] Upload listing assets/copy and verified Android bundle; inspect console validation.

Android release finished and AAB verified: com.sportystocks.twa 2.0.0 (16), debugging disabled, SHA256 c13ab8e1b98e26ecd336d62591592417624857c22de6162b615c25559464a809. Local file upload blocked by Chrome extension file URL permission; owner asked to enable it. No availability change.

## White app icon and Play review — 2026-10-03

Acceptance: retain original green vector logo on white native/store icons; rebuild as Android 2.0.0 (18), iOS 2.0.0 (2); verify signing, upload replacement, finish accurate declarations and submit for review. Keep app unpublished until approval.

- [x] Export and verify white native/store icons from original vector source.
- [ ] Build replacement store artifacts with existing credentials.
- [ ] Complete data safety, app access and rating checks; upload replacement and submit.

Checkpoint: original-key Android build 16 accepted by Play; target SDK36, no release errors. Warnings: 26 non-phone devices removed; optional R8 map missing (minification defaults false). Native symbols attached. New listing saved with five real-app dark screenshots and feature graphic; legacy tablet/PC assets removed. AI-assisted promotional layouts declared; original logo unchanged. Data-safety draft now includes Firebase/profile/feedback categories and corrected https://www.sportystocks.com/delete-account. Managed publishing unavailable while unpublished, so availability remains unchanged. Owner requests white app icon before final review.

Review checkpoint: owner explicitly authorized updating Play reviewer credentials; current documented appreview account saved in Sign in details (password never displayed). Store settings retain Game → Simulation, sport/simulation tags and valid contact website. Current release contains no ads. Build 16 included unused SDK advertising permissions despite disabled Firebase ID collection; Android 17 canceled and replacement 18 blocks AD_ID, ACCESS_ADSERVICES_AD_ID and ACCESS_ADSERVICES_ATTRIBUTION. Build 18 is compiling; iOS white-icon build 2 queued. Do not submit old build 16. Future ads require updating Ads, advertising ID, data safety and consent together with the ad integration.

## Submit corrected Play release — 2026-10-03

Acceptance: verified original-key Android 18 replaces 16, advertising-ID check clears, all saved listing/data-safety/access changes submitted, app remains unpublished. No commit/push.

- [x] Verify build 18 certificate, bundle, version, disabled debugging and absence of advertising permissions.
- [x] Upload corrected AAB and inspect Play checks.
- [x] Submit review and verify unpublished status; record proof.

Results: Android 2.0.0 (18) accepted; original certificate, bundle structure, debugging disabled, white launcher icon and absence of advertising permissions verified. Production release contains 18, previous 15 not retained, 16 draft superseded. Advertising-ID blocker cleared; 12 changes submitted and console shows Changes in review, pending final automated quick checks (up to 13 minutes displayed). App availability remains Unpublished; re-enable only after approval. Nonblocking warnings: 26 non-phone devices unsupported and optional deobfuscation map absent. Proof: docs/store-listing/play-review-submitted.png and play-unpublished.png. No commit/push.

## App Store listing — 2026-10-03

Acceptance: prepare Apple-specific name/subtitle/keywords/copy and correctly sized screenshots, populate App Store Connect draft, verify saved fields and document remaining build/privacy/review requirements. No automatic publishing or git commit/push.

- [ ] Inspect App Store Connect app record and current status (in progress).
- [ ] Prepare validated iPhone assets and Apple metadata.
- [ ] Populate/save listing and identify remaining release requirements.

## Tablet store screenshots — 2026-10-03

Acceptance: capture real tablet UI, export store-valid assets, upload to Play 7-inch/10-inch and Apple iPad slots; verify saved images. Do not submit a new release or commit/push.

- [ ] Resolve iPad support (current production config is iPhone-only; owner asked whether to enable native iPad).
- [ ] Prepare Android tablet emulator and capture actual tablet layout.
- [ ] Export, inspect and upload tablet assets to both store drafts.

Checkpoint: Android SDK is installed but has no emulator/image. Preparing official emulator packages using existing SDK licenses. Apple metadata drafted and saved separately; tablet uploads require accurate screenshots rather than stretched phone captures.

## First-trade conversion instrumentation — 2026-10-06

Acceptance: only the account's first successful completed buy/sell qualifies across devices; existing traders do not qualify; failed trades produce no conversion; no gameplay/account identifiers sent to Analytics; backwards compatible RPC metadata. Firebase delivery remains best effort, not exactly once.

- [x] Audit current Firebase events and trade locking/schema.
- [x] Add server-authoritative `is_first_trade` JSON metadata under existing user row lock and apply hosted migration.
- [x] Emit bounded `first_trade` event only on explicit server confirmation.
- [x] Verify regression tests, mobile/root typecheck and lint.

Checkpoint: migration 20261006164335 applied through `supabase db push`; no new tables or native SDK/config changes. Tests compare stripped migration bodies exactly with previous buy/sell functions to protect ledger/validation behavior. Live Android delivery and concurrent hosted trading are not yet exercised. No commit/push or mobile deployment.

Results: server migration applied; mobile event catalogue/RPC type/trade screen and Analytics documentation updated. 13 targeted regression tests pass; mobile `npx tsc --noEmit` and `npx expo lint`, root `npm run type-check:once` and `npm run lint` all pass. Migration-body tests prove no changes to financial behavior apart from the returned eligibility flag. Live Android ingestion and cross-device concurrency require end-to-end validation; no test trades placed against customer accounts. Mobile JS remains unpublished.

### First-trade durability correction — 2026-10-06

The initial ledger-only check was superseded because prelaunch cleanup deleted historical trades. Migration 20261006164855 now reuses users.has_completed_first_trade: eligibility is read under the existing account lock and the flag is set atomically with the successful trade. Backfilled from preserved last_trade_at and retained completed BUY/SELL transactions. Verified through the service-role Supabase client that all 92 historical trading accounts from the 490 completed archived trades exist and are flagged true; no account IDs or private backup data were printed or added to source.

- [x] Apply migration-first correction to hosted database.
- [x] Verify all historical backed-up trading accounts are durably marked.
- [x] Run 14 regression tests, including preservation of financial function bodies and flag-before-write ordering.

No mobile JS change required for the correction; the same is_first_trade response is consumed by the published OTA. Original root/mobile typecheck and lint passed; final targeted regression tests pass. Live new-user Android ingestion and concurrent hosted trade delivery remain unverified.

## Trending scores and two-way movers — 2026-10-06

Acceptance: keep compact holder rankings. Shared Home/Market team cards show the team's latest completed game with opponent, score, date and result, or an honest unavailable state. Home exposes three biggest increases/decreases; Market shows strongest increase and decrease in the selected sport. Preserve shared brand styling and bounded reads.

- [x] Implement latest-score read and two-way movers/cards.
- [x] Verify ranking/score invariants, root/mobile checks and Android preview.
- [x] Record results and preview captures.

Results: compact holders preserved. Home offers three increases/decreases via segmented control; Market pairs the biggest positive and negative move in the selected sport. Both use TeamHighlightCard with final W/L/T, team-perspective score, opponent, home/away and date. Hosted latest-result migration deployed and 12 anonymous results/source comparisons plus input bounds verified. 79 unit tests, root/mobile types/lint, seven native YAML validations and diff checks pass. Android social discovery passes across both mover directions, feed/profile/holder paths and Market card navigation; captures visually verified. Evidence: maestro-results/social-discovery-1791328095012. Preview OTA f16217b3-33e8-4ac5-9a45-d345c5dc21dc only; no production app publication, commit or push.

## Holdings ring center — 2026-10-07

Acceptance: percentage and Unrealized label remain centered on separate single lines inside the ring, including narrow phone layouts. Preserve team slices, labels and return arithmetic.

- [x] Replace the padded center badge with fitted, centered brand text and inset its width from the ring's inner diameter.
- [x] Verify root/mobile types and lint, and inspect the resulting diff.

Checkpoint: the badge's horizontal padding consumed the narrow ring's text space, wrapping the percent sign. Both center text lines now fit independently within an explicit width.

Results: HoldingsRing uses an inset center width, removes the padded badge, and fits each centered text line independently. Root `npm run type-check:once` / `npm run lint` and mobile `npx tsc --noEmit` / `npx expo lint` passed; formatting and diff checks passed. Native rendering has not been verified for this change. No app update published and no commit/push.

Screenshot verification: published Android preview OTA 04b1f73e-386a-4c28-9708-b43e55d45522 (production unchanged). Dedicated account had no holdings, so inspected an existing public five-team profile read-only. Maestro navigation/capture passes; native screenshots show +10.98% on one line and Unrealized centered below, including a 360dp phone with 1.3 font scale. Captures: /tmp/sporty-holdings-ring-fixed.png and /tmp/sporty-holdings-ring-fixed-phone.png. Emulator density/font scale restored to 420/1.0. No trades, commits or pushes.

## Empty holdings ring center — 2026-10-07

Acceptance: both own and public profiles show only ring slices and external team labels; the center contains no text or badge.

- [x] Remove the center overlay and unused return/cost calculations from HoldingsRing and both callers.
- [x] Verify root/mobile typecheck/lint and native preview.

Results: center overlay removed from HoldingsRing; unused cost prop/calculations removed from both own/public profile callers. Root/mobile types and lint plus diff checks pass. Android native read-only profile capture passes and visibly confirms an empty center with external team labels intact. Preview OTA dddcdb11-bfc3-4d62-ae34-fc63a7be21b3; screenshot /tmp/sporty-holdings-ring-empty.png. No production publication, trades, commit or push.

## Daily free-share reward and reveal — 2026-10-07

Acceptance: one daily share selected uniformly from active teams priced 3–7 Sporty Coins; server owns eligibility and exactly-once grant. Gifted holding uses award price as cost basis, is immediately sellable, and does not count as a user trade/first-trade conversion. Existing positions merge correctly. No eligible teams retains the 5-coin fallback. Mobile shows a ready card, tap-to-reveal crest/value, Added to your portfolio, View team and Continue. Challenges/badges remain intact and pending rewards survive retries/restarts.

- [x] Implement and apply migration-first reward ledger/metadata changes with concurrent retry safety.
- [x] Implement reveal UI, refresh affected portfolio reads, and update reward copy/analytics as appropriate.
- [x] Verify regression coverage, root/mobile checks, hosted dedicated-account idempotency and Android preview capture.

Decisions: server awards at first daily open as today, while the reveal hides the selected team until tapped. No paid trade is created by the gift. Preserve existing coin rewards and old event rendering compatibility. Production mobile publication and git commit/push are not part of this request.

Results: migration `20261007132728_update_daily_visit_free_share.sql` applied to
hosted Supabase. The server grants one random eligible share per local day,
merges holdings at the award cost basis and records a zero-coin BONUS with a
share snapshot. Existing daily rewards are preserved; no share grant changes
first-trade flags. Mobile implements reduced-motion-aware reveal, reward-specific
acknowledgement, View team, portfolio refresh and Free share Activity entries.
`daily_share_revealed` is engagement only. Hosted dedicated-account verification
passed initial and repeated execution, including six concurrent opens, accounting,
trade isolation and access checks. Android native flow passed reveal/restarts/team
navigation; screenshots visually inspected. 81 unit tests, eight native YAML
validations, root/mobile typechecks and lint, formatting and diff checks pass.
SQL rollback fixture was updated but not run (no direct database connection).
Android preview OTA `e7b86b42-7cd2-4e42-8eaf-ec7367a49412` only; hosted reward
logic is live, production mobile reveal unpublished. No commit or push.

## Daily share reveal confetti — 2026-10-07

Acceptance: one brief decorative burst on Reveal; no motion with reduced motion enabled; preserve reward accounting and usable buttons.

- [x] Add a bounded native-driver confetti burst with no new dependencies.
- [x] Verify root/mobile typechecks, lint and formatting.

Results: Reveal triggers a 1.1-second gold/neutral confetti burst around the crest. Twenty fixed particles animate using native-driver transforms/opacity, ignore touch and accessibility traversal, and fade completely. Reduced motion skips the burst and stops it if enabled mid-animation; unmount stops animations. Root/mobile typechecks and lint plus formatting/diff checks passed. Device animation not visually verified; no OTA publication, commit or push.

## Publish daily reveal confetti — 2026-10-07

Acceptance: publish committed Android reveal/confetti to the production EAS channel and verify the update target and runtime.

- [x] Confirm clean committed source and existing production profile.
- [x] Publish Android OTA and inspect EAS publication receipt.

Verification: 81 unit tests, eight native YAML validations and root/mobile typechecks/lint passed for the committed source. Confetti has not yet been visually verified on a device.

Results: EAS confirmed Android production publication, update group `f9326cb4-b727-4071-87c0-a9e92f9d254d`, Android update `01a116e4-5fba-7d94-9ab7-76c08a14ed75`, runtime `3fc0228c5fd94ed74128ffd736835c5a151e2f7b`. Export and upload succeeded. Includes daily reveal/confetti and empty ring from commit `33e1323`; only the task log changed afterward. Device receipt/animation remains unverified. No store build or git commit/push.

## Daily app email cron — 2026-10-07

Acceptance: application-owned cron sends yesterday's Sporty Stocks summary to the owner's requested email at 11:00 America/Toronto, covering GA4 first opens and database registrations/trades/referrals/activity. Exclude dedicated QA; distinguish unavailable analytics from zero; prevent duplicate daily sends; protect endpoint with CRON_SECRET. No ChatGPT scheduled automation.

- [x] Add private hosted aggregate/report-delivery migration and verify access boundaries.
- [x] Implement timezone-aware digest, GA4 reader, Resend email and authenticated Vercel cron.
- [x] Verify DST/failure cases, types/lint/build and preview report; verify delivery idempotency in production below.
- [x] Configure production credentials/access, deploy and verify initial delivery.

Schedule: 11:00 Toronto (owner requested), previous calendar day. GA4 data may still be processing; first_open is first launch per app installation, not exact store download count. Google Analytics Data API is enabled and the approved restricted Viewer access is saved. Live report reads succeeded: October 6 shows 1 Android first open, 5 active users, 19 sessions and 1 first-trade event. GA4's reporting timezone is America/Los_Angeles, disclosed separately from Toronto database boundaries.

Results: both reporting migrations applied to hosted Supabase; 17 aggregate metrics independently reconciled against paginated source rows and anonymous/authenticated access denied. 87 unit tests, root typecheck/lint, local production build and hosted production build pass. Deployment `dpl_FYyBsD3SewyFU29zy5mMzArB5N6S` is READY and aliased to sportystocks.com. Vercel project API confirms the daily digest cron is enabled. Unauthenticated endpoint returns 401. Three concurrent authenticated manual requests yielded exactly one sent email and two already_sent responses; another retry also returned already_sent. October 6 report record is SENT with analyticsAvailable=true; Resend email `01a1176d-2708-7256-99e2-25031a3bc927` is delivered. Root .vercelignore allowlist fixes generated native symlink/file-count upload failures and reduces website source upload to 2.1 MB. No commit/push.

## Streamline daily email and add referrals sent — 2026-10-07

Acceptance: omit lifetime totals, analytics link and explanatory footer in HTML/text; include referrals sent from native invite_shared events; retain unavailable handling and daily delivery guard.

- [x] Update renderer and GA4 event aggregate.
- [x] Verify unit coverage, live preview, root checks and production build.
- [x] Deploy and verify the updated production cron.

Results: HTML and plain-text footer/lifetime totals removed, and referrals sent aggregates native invite_shared events across Android/iOS. Live preview shows the requested compact format and referrals sent=0 for October 6. Regression assertions cover referral aggregation and footer absence. 87 tests, root types/lint, local and hosted builds pass. Production deployment dpl_G61H72GxzzgEDoPFnurpjEikB1Ba is READY and aliased to sportystocks.com; authenticated production retry returned already_sent. Future daily reports use the new format; previously sent/persisted reports remain unchanged. No additional email, commit or push.

## Browser CI missing email configuration — 2026-10-07

Acceptance: production build and read-only browser tests work without RESEND_API_KEY; unconfigured email sends return the existing explicit error, with no network calls.

- [x] Reproduce missing-key import failure and add a regression test.
- [x] Initialize Resend inside guarded send paths.
- [x] Verify CI-style build, browser projects, unit tests and lint/types; document local Firefox limitation.

Results: GitHub run 37663152566 failed before browser execution because eager Resend construction threw during /api/feedback route collection. The new missing-key test reproduced the same import error, then passed after moving construction into each existing guarded send path. All five email functions return the existing configuration error and make zero requests without a key. 88 unit tests and lint pass. CI=1 RESEND_API_KEY='' production build/typechecking succeeded, and 63 smoke/Chromium/mobile-Chromium/WebKit tests passed. All Firefox tests failed before test execution with the installed macOS Firefox reporting 'Could not find profile folder'; focused retries with /tmp and /private/tmp also fail. This is a local browser-launch limitation separate from the original CI build failure. GitHub run has not been rerun with this uncommitted fix. No commit, push, deployment or emails.

## Allocate existing empty portfolios — 2026-10-07

Acceptance: only the captured existing users with zero holdings receive random whole-share portfolios at quotes updated today; spend the maximum achievable balance, conserve balance + cost basis, record dated allocation ledger entries, preserve organic first-trade/referral state, and leave existing holdings untouched. Paginate reads, retain a private before/plan/after audit, and recheck eligibility under the database account lock.

- [x] Inspect hosted eligibility, prices and trading side effects.
- [x] Implement and test random integer-cent allocation and restricted atomic RPC through migrations.
- [x] Apply hosted migrations, capture dry run, execute once and reconcile every account.
- [x] Record verified results and run relevant lint/typechecks.

Checkpoint: hosted project has 175 profiles, 168 empty portfolios and 168,185 SC in eligible balances. 82 unlocked teams above the 0.50 buy floor have October 7 quotes. Assigned holdings must not masquerade as organic trades or trigger invite payouts; use a distinct ALLOCATION ledger type.

Results: hosted allocation completed for all 168 captured empty portfolios on October 7, creating 1,833 whole-share holdings and 1,833 ALLOCATION ledger entries at same-day quotes. Spent 168,185 SC with exactly 0 SC remaining across the cohort. Reconciled every holding quantity, price, cost basis, timestamp and ledger debit against the saved plan; balance + cost basis equals each original balance. Seven existing holders and their balances/holdings were unchanged. Deposits, durable first-trade flags, last-trade timestamps and referral state were unchanged. Private before/plan/receipts/after audit retained under `backups/empty-portfolios-2026-10-07T20-31-50.553Z.json*`. Hosted safety checks proved changed quotes/balances reject without writes, anonymous callers are denied and existing holders are skipped. Five new planner regressions and all 93 unit tests passed; root/mobile typechecks and lint, formatting and diff checks passed. Added mobile activity label and root enum type; no app update publication, commit or push.

## 2026-10-09 — Acquisition activation improvements

Acceptance: guests understand the free game and have an explicit first-team action; first-trade intent survives authentication/restart with explicit confirmation; onboarding requires only username; funnel diagnostics are bounded and development traffic is excluded; inactive Shop is absent from main navigation. Existing unrelated edits remain intact.

- [ ] Implement guest guidance, trade preview/return, simpler onboarding and first-trade success.
- [ ] Add funnel diagnostics, screen-view correction and persistence regression tests.
- [ ] Audit confirmed test accounts and public leaderboard exclusions.
- [ ] Align store/ad copy, prepare gameplay creative and capped experiment/usability protocol.
- [ ] Run root/mobile checks and available native validation; publish only verified compatible changes.
- [ ] Record live-service blockers, human usability requirement and campaign status.
