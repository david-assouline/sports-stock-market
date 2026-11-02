# Backlog

Everything still open after the 2026-10-30 → 11-01 audit. The findings and the
reasons behind each item are in `tasks/audit-2026-10-30.md`. Items are grouped
by what they need before work can start. Remove an item when it ships.

Last updated: 2026-11-01 (second pass).

---

## Verify (no decision needed)

- [x] **Android push works.** Confirmed 2026-11-01: after the FCM key got
      _Firebase Cloud Messaging API Admin_, the 13:30Z push to an Android-only
      player came back `ok` (every earlier Android receipt was `error`).
- [x] **Batched price job in production.** Confirmed 2026-11-01: the 04:00,
      08:00 and 12:00Z runs took 10–12s (the old code ran 51–60s against a 60s
      limit), and `pricing_sport_health` is `ok` for every sport in season.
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

## Game economy

All four items decided and shipped 2026-11-01.

Fixed 2026-11-01: the price factor now keeps a 5% house edge (odds × 100 ÷
0.95), trade-ups count only gifts still held, payout retries skip players already
settled, gift transfers record their basis (`transactions.transferred_cost`), late payouts paying shares bought after the title, trading
during a payout, and buying a frozen-price champion after a final (trading now
closes from the final until the payout).

## Security

- [ ] **Guest gift rerolls** (owner deferred 2026-11-01; revisit if guest gift
      counts spike). `draw_guest_gift` and `start_draft` throttle on the
      first `x-forwarded-for` hop, which a client can set. That allows unlimited
      rerolls, and a few hundred calls trip the global caps for real guests. Test
      which client-IP header Supabase's edge sets, then key on it, or rate-limit
      at the Vercel firewall.
- [ ] **Enforce the content security policy** around 2026-11-08. It runs
      report-only since 2026-11-01 (`next.config.ts`). Search Vercel logs for
      `[CSP]`; add any real host to the policy, then rename the header to
      `Content-Security-Policy`.

## Product and site decisions

Decided and shipped 2026-11-01: game results sync twice a day (06:05 and
22:05 UTC); only division matchups are indexed and in the sitemap (others
render `noindex`); sport pages use sport names (`/teams/hockey/tor`, with 308s
from the league codes); "Free to play. No cash value." stays on the home page;
the unused repository layer is deleted; the app sets a `signup_week` GA4 user
property.

- [x] **Register `signup_week` in GA4**: done 2026-11-01 (user scope, property
      557174592). Values appear once signed-in players open the updated app.

## Website and SEO

- [x] Growth pages: season result pages shipped 2026-11-01 as `/champions` and
      `/champions/{sport}/{year}` (read-only `get_champions` and
      `get_champion_prices` functions), linked from the footer, sitemap and
      `llms.txt`. Football 2025–26 has no game data, so its page has no chart. (Championship odds by sport shipped
      2026-11-01 as `/odds/hockey`, `/odds/football`, `/odds/basketball`; daily
      movers with the game behind each move shipped 2026-11-01 as `/movers`,
      owner approved the preview.)

## Features (roadmap)

Per the 2026-10-05 lesson, every visual item gets one restrained preview for the
owner's reaction before more are built.

**Top 5:**

1. [-] **Final-whistle reprice (M).** Declined 2026-11-01: it needs a bigger
   Odds API plan (about $30 a month). Results keep reaching prices within 4h.
2. [x] **Lock countdown chips (S).** Shipped 2026-11-01: `get_market`
       returns `locks_at`; the chip shows on held, favorite and watched teams
       (Home, Market) and the trade sheet explains the lock.
3. [x] **Price alerts and a watchlist (M).** Shipped 2026-11-01:
       `watched_teams` (20 max), star and alert price on the team screen, a
       Watching section on Market, `price_alert` pushes from the hourly job
       (3 a day max, quiet hours kept, outside the daily cap).
4. [x] **Weekly recap and share card (M).** Shipped 2026-11-01:
       `get_weekly_recap`, the `/recap` screen and share card, a Home card from
       Monday to Wednesday, and a Monday/Tuesday `recap` push when the week moved.
5. [x] **Private groups (L).** Shipped 2026-11-01: `groups` and
       `group_members` (50 members, 10 groups a player), 8-character codes at
       `/i/CODE`, standings "Since joining" and "This week", Ranks row, create
       and join-by-code sheet, website group invite page. No feed or chat yet.

**Built 2026-11-02, not yet shipped** (the rest of the roadmap, in five
batches, each previewed):

- Home: chart you can drag along (1W/1M/3M/All; teams get All too), "◆14.20 to pass
  Jordan" strip (`get_rank_neighbor`), a "New high" chip, and once-only
  ◆1,500/2,000/3,000/5,000/10,000 milestone moments (`sync_game_layer`).
- Accessibility: reduce motion on the gift bump, reward toast, claim chip,
  sale confetti, tab bar and price charts; every chart has a spoken summary.
- Trading: "N players bought today" on team pages (3+, `get_team_buyers_today`),
  long-press a row to trade, buy by coins (◆100/250/500/Max) with a big
  "Pays ◆X if they win", Market split into Your teams / Playing soon /
  Everyone in a virtualized list.
- Pushes and seasons: six switches in Profile → Notifications
  (`users.push_muted`); kinds sent 4 times unopened rest 14 days; off-season
  sports show their return ("Back Mar 25 for Opening Day", set in `/admin` →
  Trading) with Remind me and a `season_open` push when the sport is switched
  back on; Season Wrapped at `/wrapped/<payout>` (the payout push opens it).
- Head-to-head between friends (bragging rights only, `duels`), Game Day
  (`/gameday`, no live scores), playoff series (`/playoffs/<sport>`, windows in
  `playoff_windows`).
- Shop tab: cosmetics for Sporty Coins (purchases lower the portfolio, by
  owner decision) and the Winter Pass, unlocked by weekly challenges.

Not built: the Home screen widget (owner excluded it) and an iOS Live
Activity (skipped: scores sync twice a day, so there's nothing live to show).

Checks once shipped:

- [ ] The first real duel settles on the Monday after it (both records move).
- [ ] The first Shop purchase shows as "Shop purchase" in Activity and lowers
      the leaderboard value.
- [ ] `/admin` → Trading saves a return date (needs your sign-in).
- [ ] Opening Day 2027: switching baseball on sends `season_open` pushes to
      players who tapped Remind me. Update `playoff_windows` and the MLB
      return date if the lockout moves the season.
