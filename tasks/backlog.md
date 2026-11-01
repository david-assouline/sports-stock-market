# Backlog

Everything still open after the 2026-10-30 → 11-01 audit. The findings and the
reasons behind each item are in `tasks/audit-2026-10-30.md`. Items are grouped
by what they need before work can start. Remove an item when it ships.

Last updated: 2026-11-01 (second pass).

---

## Verify (no decision needed)

- [ ] **Android push works.** On 2026-11-01 `play-publisher@sportystocks.iam.gserviceaccount.com`
      (the FCM key in Expo) got _Firebase Cloud Messaging API Admin_. Confirm the
      first Android push sent after that has `receipt_status = 'ok'` in `push_log`.
      Before the fix every Android receipt was `error` (`DeveloperError`, FCM 403).
- [ ] **Batched price job in production.** The first run on the new code was
      2026-11-01 04:00Z. Check its duration in Vercel logs (the old code ran 51–60s
      against a 60s limit) and that `pricing_sport_health` is `ok` for every sport.
- [ ] **App changes on a real device** (shipped by OTA 2026-11-01, never run signed in):
  - [ ] Tapping a push that launches a closed app opens the right screen and sets
        `push_log.opened_at`.
  - [ ] Opening the sign-up confirmation email sends `auth_result` with
        `outcome: confirmed`.
- [ ] **New app analytics** (shipped 2026-11-01, reach players with the next OTA):
  - [ ] `first_trade` carries `from`: `guest` | `direct` (GA4 → Events →
        first_trade, `from` dimension).
  - [ ] Android sign-ups land in `install_attributions` with a `utm_source`.
- [ ] **`/admin` → Weekly cohorts** renders for the owner account (built and
      render-tested, but `/admin` needs your sign-in).
- [ ] **Daily digest additions.** The next email shows an "Odds API credits" row
      and, from 2026-11-01's data, confirmation emails in the funnel row.
- [ ] **Trading close end to end.** At the next final, confirm the price job closes
      the sport after 2 market-closed runs, the alert email says so, `/admin` →
      Trading shows it, and the payout reopens it.

## Next store build (not OTA)

- [ ] Run `npx expo install --fix` in `apps/mobile` just before building. On
      2026-11-01 nine Expo packages were a patch behind (expo 57.0.26 → 57.0.31,
      expo-router, expo-updates, …). Also add `expo-asset` as a direct dependency
      (it's a peer of `expo-audio`, installed today only through `expo`). This
      changes the runtime fingerprint, so it can only ship in a store build.

## Game economy (needs your call; database changes)

- [ ] **Medium: the 0.95 price factor gives players the edge.** Price =
      p × 100 × 0.95 and the payout is 100, so buying every team in a sport costs
      about 95 and returns 100. Options: price at p × 100 / 0.95, or pay
      `100 × house_edge`.
- [ ] **Medium: trade-ups don't count gift shares that were sold.** Sell gifted
      shares, rebuy, trade up. Subtract sells and expiries since the first gift, or
      track "gifted shares remaining".
- [ ] **Medium (mostly mitigated): a payout retry could retire positions opened
      between attempts for 0.** A failed run now keeps trading closed, which stops
      new positions. Remaining hardening: skip players who already have a
      transaction on that payout id.
- [ ] **Low: gift sends, invite holds and trade-ups drop cost basis** from
      realized P&L, so a ledger replay doesn't reconcile. Record the basis on those
      EXPIRY rows.

Fixed 2026-11-01: late payouts paying shares bought after the title, trading
during a payout, and buying a frozen-price champion after a final (trading now
closes from the final until the payout).

## Security (each needs a check first)

- [ ] **Guest gift rerolls.** `draw_guest_gift` and `start_draft` throttle on the
      first `x-forwarded-for` hop, which a client can set. That allows unlimited
      rerolls, and a few hundred calls trip the global caps for real guests. Test
      which client-IP header Supabase's edge sets, then key on it, or rate-limit
      at the Vercel firewall.
- [ ] **Token sign-in links.** The app's auth deep link still accepts raw
      `access_token` / `refresh_token` (a login CSRF). Confirm in the Supabase
      dashboard that no email template sends `#access_token` links, then drop
      that branch in `apps/mobile/src/lib/auth-links.ts`.
- [ ] **Invite email abuse.** `/api/invite/email` lets any new account send 10
      emails a day to any address, with the username in the subject. Require some
      account age or a first trade, add a global daily cap and a suppression list.
- [ ] **Content security policy.** None is sent (HSTS comes from Vercel). Start
      with `Content-Security-Policy-Report-Only` and a reporting endpoint, allowing
      GA and Vercel Analytics, then enforce.

## Product and site decisions

- [ ] **Game sync frequency.** `sync-games` runs once a day (06:05Z), so scores
      and finals can be 24h old. More runs cost 2 Odds API credits per sport each.
- [ ] **Matchup pages.** About 1,430 template pages are in the sitemap and risk a
      thin-content judgement. Keep only rivalry and division pairs, and give each
      its own copy.
- [ ] **Sport-name URLs** (`/teams/hockey/tor`) with 301s from the league codes,
      so search breadcrumbs follow the brand rule.
- [ ] **Home page copy.** Keep or drop "Free to play. No cash value."
- [ ] **Unused repository layer.** 9 of 10 files in `src/lib/supabase/repositories/`
      are imported by nothing (`game.ts` is used by `/draft`). Delete them and
      update CLAUDE.md, which still tells agents to use that layer.
- [ ] **Link GA4 to accounts.** Either a coarse `signup_week` user property (fits
      the no-ID policy) or the opaque Supabase UUID as the GA user ID (Crashlytics
      already gets it).

## Website and SEO

- [ ] Growth pages: daily movers, "why did X drop today" from game results,
      season result pages. (Championship odds by sport shipped 2026-11-01 as
      `/odds/hockey`, `/odds/football`, `/odds/basketball`.)

## Features (roadmap)

Per the 2026-10-05 lesson, every visual item gets one restrained preview for the
owner's reaction before more are built.

**Top 5:**

1. [ ] **Final-whistle reprice (M).** When `sync-games` sees a final, reprice that
       sport at once and send the real move ("Oilers won. Your 12 shares: +◆8.40").
       Today the result can take up to 4h to reach prices.
2. [ ] **Lock countdown chips (S).** "Locks in 42m" on held and favorite teams and
       in the trade sheet.
3. [ ] **Price alerts and a watchlist (M).** Star teams and get alerted at a price or
       on a ±10% day. A `price_alert` push kind that skips the 1-a-day cap but
       keeps quiet hours.
4. [ ] **Weekly recap and share card (M).** Monday morning: the week's change,
       best and worst team, rank move and call record, with one share card. It's
       the template for Season Wrapped.
5. [ ] **Private groups (L).** A group code reusing the `/i/CODE` plumbing,
       scored by % return since joining. Call them "Groups", never "leagues".

**Also proposed:**

| Feature                                                                   | Effort | Note                                                                                                                    |
| ------------------------------------------------------------------------- | ------ | ----------------------------------------------------------------------------------------------------------------------- |
| Buy receipt ("You're backing the Oilers: 5 shares, pays 500 if they win") | S      | Regular buys close silently today. Show one design first.                                                               |
| "Your teams" right under the Home hero                                    | S      | It sits below 6 other sections.                                                                                         |
| Interactive Home chart (scrub, 1W/1M/3M/All)                              | M      | Reuse the team `PriceChart`.                                                                                            |
| All-time-high and milestone moments                                       | S      | Restrained; honor reduce-motion.                                                                                        |
| Near-you rank strip on Home ("◆14 to pass Jordan")                        | S      | The leaderboard push already computes the passer.                                                                       |
| Onboarding screen that teaches the price ("costs ◆12, pays ◆100")         | M      | Aims at `first_trade`.                                                                                                  |
| Social proof on team pages ("38 players bought today")                    | S      | The data exists.                                                                                                        |
| Quick trade from long-press on rows                                       | S      | Share the trade sheet's submit lock.                                                                                    |
| Off-season "Next season" mode and Opening Day events                      | M      | Baseball is off now.                                                                                                    |
| Playoff bracket view                                                      | M      | The most dramatic price period.                                                                                         |
| Season Wrapped at payout                                                  | M      | Deep-link from the payout push.                                                                                         |
| Weekly head-to-head with a friend                                         | M      | Game layer, so trophy yellow is allowed.                                                                                |
| Game Day hub, then an iOS Live Activity                                   | L      | Second screen during broadcasts.                                                                                        |
| Home screen widget                                                        | L      | Keeps streaks alive without a push.                                                                                     |
| Cosmetic Shop and Season Pass (cosmetics only)                            | M      | Never sell coins or draws for money. Parked design: `deferred/shop-preview.tsx`.                                        |
| Coin-based trade quantity ("Spend 100 / 250 / Max")                       | S      | Show payout-if-they-win prominently.                                                                                    |
| Market list sections (Your teams / Playing today / Everyone), virtualized | M      | 94 rows render at once today; fine now, revisit if the team count grows.                                                |
| Accessibility pass                                                        | S/M    | Reduce-motion on reveals, a Dynamic Type cap on the hero, spoken chart summaries. (44pt touch targets done 2026-11-01.) |
| Per-kind push settings and smarter push ranking                           | S      | Fewer opt-outs.                                                                                                         |
