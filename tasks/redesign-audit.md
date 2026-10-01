# Brand-book audit (2026-10-01)

Three read-only audits of the Next.js app against brand book v1.0 ("Home Colors+").
Context: the logged-in web app is being replaced by a React Native app; the web
stays for marketing + SEO. Findings for logged-in pages matter only as a spec of
what the mobile app must re-implement; findings for public pages + shared copy
still apply to the website.

## Cross-cutting (web)

- `globals.css`: `--primary`, `--accent`, `--ring`, `--sidebar-primary` are green (hue 145) in both themes →
  every default button, focus ring, hover, link and active nav is green. Remap primary → ink #0C0E14,
  accent → #F2F3F6, ring → ink; success #1A7F36/#7FE38A; destructive #C2410C/#FF7A66.
- Dark palette #292b2d/#313335/#363839 is off-brand → #0C0E14/#171A22/#262A35. `layout.tsx:125` forces `dark`.
- Fonts: Geist (`layout.tsx:3,13-21,139`, `globals.css:9-10`) → Onest + Martian Mono.
- `layout.tsx:112-113` `maximumScale:1, userScalable:false` blocks zoom (WCAG 1.4.4). `themeColor:#000000`.
- `ui/button.tsx`: `rounded-md`, heights 32–40px (<44), `success` (green) variant used for Buy.
- `team-avatar.tsx:24` `rounded-full` → 12px square (12 importers).
- Broken `hsl(var(--…))` on oklch tokens: `team-stock-card.tsx:70`, `ui/sidebar.tsx:491`.
- Amber "Trading locked" notice duplicated: stock-detail:279-308, trade-dialog:158-187, holdings-table:572-601.
- Emoji in UI: market-content:21-26 & ticker-bar:9-14 (sport emoji), leaderboard-table:21-32 (medals), admin:98, payout-form:187-188, referral-card:146.
- Dead code: section-cards, nav-documents, nav-secondary, nav-user.
- No shared money formatter; 9 `Intl … currency:'USD'` formatters (header-user-button:46, nav-user:48,
  chart-area-interactive:143, leaderboard-content:103, leaderboard-table:34, user-rank-card:14,
  referral-card:20, portfolio-composition-chart:38, portfolio-hero:38).

## Server/user-facing strings with $ (needed by both web and mobile)

- `lib/supabase/repositories/trade.ts:118` (insufficient funds), `:204`, `:379` (transaction descriptions)
- `lib/services/season-payout.ts:276` (payout description)
- `lib/email/resend.ts:98, 160 (subject + emoji), 223`

## Public / marketing pages (web — still in scope)

- Landing `page.tsx`: H1 not tagline-led (279-280); off-palette Instagram/Discord pills (283-307); green CTAs (322, 514);
  green play-money callout (387-393); "Free Game" green pill (504); gradient bg (257); JSON-LD `priceCurrency:'USD'` (103, 147).
- landing-interactive-chart: green/red Buy/Sell (207-222), USD formatter (97-104, 188), `$` axis (174).
- landing-recent-trades: `$` (363, 369); green BUY / red SELL badges (338-343).
- landing-top-traders: USD formatter (65-72, 111); off-palette rank colors (54-60).
- landing-live-activity: fabricated "sold … for $X" toasts (15-65), DollarSign icon — consider removing.
- landing-feature-comparison: "$100" (31); "sports betting meets the stock market" (135) contradicts positioning; broken copy (51).
- landing-faq: $ (27, 32, 47, 77), "virtual money" (32, 42, 47), "Can I lose money?" (40-42).
- landing-footer: link targets ~20px; disclaimer should name Sporty Coins.
- about: $ (71, 73, 189, 228), green icons/numerals, green CTA.
- contact: green chip/link (35-42). privacy/terms: "virtual currency" wording; `new Date()` "last updated" changes every render.
- how-to-play: $ (10, 24, 43, 67, 103, 121, 144, 213, 286); green step circles; "house edge" (145).
- learn: $ (18, 104, 124, 215, 313); green eyebrow/callout/bullets.
- glossary (+[term]): $ (194, 231); JSON-LD echoes `glossary-terms.ts`.
- `lib/data/glossary-terms.ts`: largest $ source — lines 61-992 (≈45 lines), "cash balance" 969, "cash reserves" 602.
- compare (+[sport], +[matchup]): $ (184, 279, 412-589); banker voice ("Investment Analysis", "implied ROI").
- sign-in / sign-up: gradient + shadow cards, green submit/links, no play-money mention on sign-up.
- Metadata: `layout.tsx:36, 83, 97`; `public/llms.txt:6-7, 23, 26, 56, 60`.
- Replacement copy: starting balance "10,000 SC", payout "100 SC per share", formula "probability × 100 SC × 0.95",
  currency "Sporty Coins (SC), play money with no cash value".

## Logged-in pages (spec for the mobile app)

- Team page uses green success Buy + red destructive Sell; brand: Buy = team color, Sell = surface grey; header/chart team-tinted.
- Portfolio profile shows three equal numbers (Total/Cash/Holdings) — needs one hero; "Cash" label banned.
- Market tabs use emoji + green underline; prices `$${toFixed(2)}`.
- Charts use gradient fills in `var(--primary)`; brand: single line, dashed baseline, end dot, gain/loss or team color.
- Game-layer hooks: streak chip + challenge card on Home; badges on profile; trophy rank chips on leaderboard; badge nudge on team page.
