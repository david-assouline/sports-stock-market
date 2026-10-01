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
