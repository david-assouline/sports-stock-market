# Brand redesign + native app — "Home Colors+" (brand book v1.0)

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

## Still open

- [ ] Rebuild in the app on RPCs: follow/unfollow, referral bonus crediting
- [ ] Supabase dashboard config for app sign-in: Apple provider (bundle id client id), Google provider,
      redirect URL `sportystocks://auth/callback`; then a development build (Apple/Google don't run in Expo Go)
- [ ] App Store URL in `src/lib/config/app-links.ts` (placeholder)
- [x] Account deletion: `/delete-account` page (Play "Delete account URL"), in-app Profile → Delete account,
      `POST /api/account/delete` (Bearer token) → `delete_user_account()` (tested in rollback). Needs a website
      deploy before the app's button works in production.
- [x] Test account: `scripts/seed-test-account.ts` + `docs/test-account.md` (owner runs `--execute`)
- [ ] Remove the Capacitor wrapper (`android/`, capacitor deps, capacitor-* components) once the Expo
      Android build replaces it on Play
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

## Pre-launch backlog (2026-10-01): finish everything before shipping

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
- [ ] Analytics + crash reporting (e.g. PostHog + Sentry), privacy-label impact

### 6. Release engineering

- [ ] Development builds (EAS) for iOS + Android; device testing both platforms
- [ ] Android emulator/device run (needs Android SDK emulator + Java, or a physical device)
- [ ] iOS: bundle id + App Store Connect record; Android: keep com.sportystocks.twa, sign with existing upload key
- [ ] Universal links / Android App Links (assetlinks.json exists for the TWA; update fingerprints)
- [ ] Remove Capacitor wrapper (`android/`, capacitor deps, capacitor-* components) after the native app ships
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

Remaining release QA: inspect the native crash's processed stack after backend symbol processing; physically tap recovery/retry (development red overlay prevented visual inspection and Simulator controls unavailable). Android device testing skipped at user request. Publish privacy changes and include diagnostics in store disclosure. Signed archive symbol upload still requires verification.
