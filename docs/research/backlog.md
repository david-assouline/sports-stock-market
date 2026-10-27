# Product R&D backlog

Ranked recommendations from the continuous R&D rounds (see `log.md` for what each
round looked at). Re-ranked every round; duplicates merged. Nothing here is shipped
or approved: each item is a proposal for the owner.

Ranking weighs expected impact on day-1/day-7 retention and daily opens against
effort and policy risk. Effort: **S** under a day, **M** a few days, **L** a week+.
"Native" means it needs a store build (not an OTA update).

Last re-ranked: 2026-10-27 (round 23).

| #   | Item                                                    | Impact        | Effort      |
| --- | ------------------------------------------------------- | ------------- | ----------- |
| 1   | Win back ~160 dormant accounts by email                 | High          | S–M         |
| 2   | Push notifications (the app has none)                   | High          | L, native   |
| 3   | Put the daily gift in front of the player               | Medium–high   | S, OTA      |
| 4   | Give "Choose my first team" something to choose from    | High          | S, OTA      |
| 5   | Championship upside on the gift reveal                  | High          | S, OTA      |
| 6   | Championship odds and "why it moved" on team pages      | High          | S–M, OTA    |
| 7   | Starter portfolio and social trading: copy, tail, react | High          | M           |
| 8   | In-app rating prompt (0 ratings on both stores)         | High          | S, native   |
| 9   | Age-rating answers check                                | Risk          | S, owner    |
| 10  | Guests open their first gift before sign-up             | High          | M–L         |
| 11  | "Your teams play today" on Home                         | Medium–high   | M, OTA      |
| 12  | Store listing: keywords and accurate release notes      | Medium        | S, owner    |
| 13  | Pay the invited friend on sign-up                       | Medium        | S           |
| 14  | Daily quests, kickoff gift and featured matchup         | Medium–high   | M           |
| 15  | Home-screen widget and game-day Live Activity           | Medium        | M–L, native |
| 16  | Daily Draft: spin-and-pick game to share                | Medium–high   | M–L         |
| 17  | Tier odds before opening                                | Medium        | S–M         |
| 18  | Tier color before the team                              | Medium        | S, OTA      |
| 19  | Bad-luck protection meter                               | Medium        | M           |
| 20  | Trade up: five gifted shares for one rarer gift         | Medium        | M           |
| 21  | Streak freeze and repair                                | Medium, later | M           |
| 22  | Friend streaks, friend picks and sending a share        | Medium        | M–L         |
| 23  | Team collection per sport (season album)                | Medium–high   | M–L         |
| 24  | Free daily "Call it" pick                               | Medium        | M–L         |
| 25  | Leagues (public cohorts parked until ~60 WAU)           | Medium–high   | L           |
| 26  | Reel sound                                              | Medium        | M, native   |
| 27  | "Open all" for queued gifts                             | Low–medium    | M           |

### Status (2026-10-27, after the owner's "fix everything")

**Live over the air (commits b8c6a9e…09729d0):** #3 gift card + first gifts open after
onboarding · #4 guest first-team picker · #5 upside on the reveal · #6 championship odds,
"if they win" row, chart fallback · #7 starter portfolio, copy portfolio, "Buy too" and
reactions · #10 guest's first gift before sign-up · #11 "Your teams play" on Home · #13
invite gift on sign-up · #14 daily quests, kickoff gift, featured matchup · #16 tier odds
before opening (weighted) · #17 tier color · #19 bad-luck protection · #20 trade-up · #21
streak freeze, repair, 7th-day ×2 · #22 friend streaks, friend picks, send a share · #27
"Open all" · copy audit (one short line per screen) · "Found in passing" fixes.

**Server live:** push sending (#2, waits for devices), pricing alerts, closed-market
handling, game locks that actually lock (every 15 min, until repriced), stale moves dropped
from Trending.

**In the 2.2.0 store build (committed last; owner triggers EAS):** push registration with
iOS provisional permission (#2), rating prompt (#8), reel sound + Sounds switch (#26).
The home-screen widget (#15) was built, then held back at the owner's request. Needs an APNs key (iOS) and an FCM v1 key (Android) in EAS.
Game-day Live Activity not built.

**Owner:** age-rating answers (`docs/store-listing/age-rating.md`, #9), store console copy
and screenshot upload (#12; boards restyled, need fresh signed-in captures), legal check
before the win-back send (#1; `scripts/win-back-dormant.ts` is dry-run only).

**Still parked:** leagues, Daily Draft, collection album, "Call it".

### Suggested order (rounds 20–21)

The ranking says what matters most; this groups it by how it can ship.

1. **Owner-only, this week (no code):** age-rating answers on both stores (#9);
   store listing keywords, positioning and the Play release-note fix (#12); a legal
   read on emailing dormant players (#1).
   Also the invite split (#13): one small migration.
2. **One over-the-air batch (JS only):** gift card on Home and auto-open after
   onboarding (#3), a real first-team picker for guests (#4), championship upside on the reveal (#5), odds and "why it moved" on
   team pages (#6), tier color (#18). All read data the app already has; #17 (tier
   odds) needs one small migration and fits the same batch.
3. **Win-back email (#1)** as soon as the legal read is done: the biggest audience
   we can reach (about 160 dormant players), and it can point at the batch above.
4. **One store build carrying every native change:** push with provisional
   permission and score alerts (#2), the rating prompt (#8), reel sound (#26), widgets (#15). Each one
   alone would cost a review cycle.
5. **Then the loops that need returning players:** starter portfolio and copy (#7),
   "Your teams play today" (#11), daily quests (#14), streak freeze (#21).
6. **Later, once there are more weekly players:** Daily Draft (#16), friend features
   (#22), collection (#23), leagues (#25).

---

## 1. Win back the ~160 dormant accounts by email

**Idea.** A one-off, then lifecycle, email to players who signed up before the app
existed and never opened it: "Your portfolio of 6 teams is worth 1,240 SC. Three
free shares are waiting in the new app." Personalized with their holdings and their
best mover since they last looked, with App Store and Play buttons and an
unsubscribe link. Follow-ups: "You have 2 unopened gifts" and a weekly
portfolio recap for opted-in players.

**Why.** Round-5 data (read-only, 2026-10-27): 179 real players (excluding 25 house
accounts), but only **11** have opened the app since the game layer launched on
2026-10-02; WAU is 4, MAU 11. The 168 accounts that signed up Feb–Sep all still
hold portfolios, about 164 have confirmed emails, and almost none signed in during
the last 30 days. That dormant base is 15× the active one, and Resend is already
wired (`src/lib/email/resend.ts`), so this needs no store build.

**Evidence.** Queries in `log.md` (round 5). Privacy policy says data is used to
"send important updates and notifications" (`src/app/privacy/page.tsx`); whether
that covers promotional email under CASL/CAN-SPAM is a legal question for the
owner (unverified). Keep the first send to a product announcement with a one-click
unsubscribe.

**Impact.** High (largest reachable audience). **Effort.** S–M. **Files.** new
`src/lib/email/` template, a service-role script or admin action in
`src/app/admin/actions.ts` (paginate `users`; see CLAUDE.md row limits), an
`email_opt_out` column via migration (round 12: not needed; `users.email_notifications`
already exists, defaults to true and is true for all 179 players. Respect it and wire
the unsubscribe link to it. A default-on flag is not the same as express consent, so
the CASL/CAN-SPAM question above still stands). **Brand.** Coins only, no league names,
no "real money"; sport names or emoji.

## 2. Push notifications, starting with the gift and the score

**Idea.** The app has no push channel today: no `expo-notifications`, no token
table, no sender (the only email is the owner's internal digest). Add one, event-led
and capped at one push per player per day by default:

1. **Your team played**: "Dodgers won. Your 4 shares are up 12% today." Fired from
   the price update after a game, for holdings that moved 5%+ (Robinhood's default
   alert threshold).
2. **Gift ready**: at the player's usual open hour, "Today's free share is waiting."
3. **Streak at risk**: evening local time, only for streaks of 3+ days.
4. **Leaderboard**: "Maya passed you this week among friends."
5. **Challenge close to done**: Sunday afternoon, one step left.

Let players star teams they don't own (a watchlist, like Robinhood's alerts on
"stocks you hold or watch"), so score pushes reach people with no holdings yet. The
app has a favorite team but no watchlist today.

Ask smart: request iOS _provisional_ authorization when onboarding ends (delivers
quietly to Notification Center with no prompt), then ask for full permission right
after the first gift reveal, when the value is obvious.

**Why.** Every daily loop we built (gift, streak, challenges) depends on players
remembering to open the app. Broker apps lean on price alerts (Robinhood: 5% or
10% movement alerts on holdings and watchlist; Wealthsimple: alerts with a buy/sell
path). Duolingo's notification bandit lifted new-user retention 2% just by choosing
better templates, and Duolingo treats volume as a protected resource (more pushes
need strong justification).

**Evidence.** [Robinhood price alerts](https://robinhood.com/support/articles/price-alerts/);
[Duolingo KDD 2020 bandit paper](https://research.Duolingo.com/papers/yancey.kdd20.pdf);
[Pushwoosh 2025 benchmarks](https://www.pushwoosh.com/blog/push-notification-benchmarks/)
(iOS opt-in under 50% is common; gaming opts in below average);
[Airship 2026 benchmarks](https://www.airship.com/mobile-app-push-notification-benchmarks-for-2026/)
(3x retention for users who got pushes in their first 90 days, a secondary
figure, unverified); provisional authorization exists in `expo-notifications`
types ([unpkg](https://app.unpkg.com/expo-notifications@57.0.3/files/build/NotificationPermissions.types.d.ts),
[OneSignal docs](https://documentation.onesignal.com/docs/ios-provisional-push-notifications)).

**Tone (Duolingo benchmark).** Duolingo's owl uses guilt ("you made Duo sad") and it
works, but it draws criticism for upsetting children, and our App Store rating is
12+. Use a sports-desk voice instead: lead with the event ("Dodgers won"), name the
player's stake, no guilt. Copy Duolingo's channel protection: after about two weeks
of ignored pushes, send one last "We'll stop these for now" and go quiet.
[UniversityXP/El País on the strategy](https://www.universityxp.com/news/2025/7/25/we-havent-seen-you-in-a-while-duolingos-passive-aggressive-strategy-for-keeping-users-hooked),
[Medium essay quoting the last notification](https://debugger.medium.com/duolingo-needs-to-chill-8f1832745ca0).

**Impact.** High; the biggest missing retention lever. **Effort.** L, **native**
(`npx expo install expo-notifications`, then a store build).
**Files.** `apps/mobile/app.json`, new `apps/mobile/src/lib/notifications.ts`,
`daily-share-reveal.tsx` (permission ask), new migration `create_push_tokens_table`
(RLS, one row per device), new cron `src/app/api/cron/send-notifications/` plus
`vercel.json`, hook into `src/app/api/cron/update-prices/` for score pushes.
**Brand.** Copy uses sport names and team names, never league names; coins only.

## 3. Put the daily gift in front of the player

**Idea.** Today the only way to open a gift is the 36-pt gift icon in Home's header
(`apps/mobile/src/components/gift-button.tsx`; `openGifts` has no other caller).
Challenge and badge _notices_ pop up on their own, but share gifts never do. Change
that: (a) right after onboarding, present the first gift's reel automatically;
(b) on the first open of each day, show a full-width "Today's free share is ready"
card at the top of Home (above the chart) until it's opened; (c) keep the icon for
the backlog of extra gifts.

**Why.** The first gift is guaranteed Epic+ precisely to make the first minute
exciting, but a new player lands on "You don't own any teams yet" with a small
badge in the corner. Round 12 data is mixed: of 11 October signups, 7 received a
gift and 6 opened one, with a median of 2.8 minutes from sign-up to first opening,
so most new players do find it. The bigger leak is later: round 5 found 15 earned
challenge and badge gifts never seen, mostly by lapsed players, and nothing on
Home says a daily gift is waiting beyond the badge. Pack games put the
pack at the center of the home screen (Pokémon TCG Pocket opens on the pack
picker; Topps BUNT's prize wheel is "front and center when you open up the app",
per [Beckett](https://www.beckett.com/news/the-continued-evolution-of-topps-bunt/)). This is also the cheap version of item 10 (gift before sign-up).

**Evidence.** Code walkthrough (round 7); round-5 unseen-gift count;
[Pocket review (Shacknews)](https://shacknews.com/article/142323/pokemon-tcg-pocket-review-score).
Measure: `daily_share_revealed` per daily active player before and after.

**Don't move it again once learned.** BUNT's 2026 store redesign drew a wall of
one-star reviews for adding taps to pack opening and hiding set progress ("If it ain't
broke, don't fix it"). Keep the header icon alongside the new card, and keep one-tap
paths to the opening and to "what am I missing".

**Impact.** Medium–high (daily return more than day-1 activation, per round 12).
**Effort.** S, OTA. **Files.**
`apps/mobile/src/lib/game.tsx` (queue the first gift after `onboarding_complete`),
`apps/mobile/src/app/(tabs)/index.tsx` (Home card), `gift-button.tsx`.
**Brand.** Trophy yellow for the card (game layer), ink button.

## 4. Give "Choose my first team" something to choose from

**Idea.** On the guest Market, the hero button "Choose my first team" only focuses
the search field. The keyboard then covers everything below it, the welcome card stays
full height, and the matching teams sit hidden under the keyboard (playtest
2026-10-27, `docs/research/playtest-2026-10-27/05-search-hidden-by-keyboard.png`).
A guest with no team in mind gets an empty text box. Instead, open a sheet: "Who do
you root for?" with a logo grid per sport (the same picker onboarding uses for the
favorite team), plus "Popular this week" and "Big favorites" rows. Picking one goes
straight to that team's preview.

**Why.** This is every new guest's first tap. The search-first path assumes a team in
mind and a working keyboard flow; most new players have the first and none of the
patience. It also sets the favorite team early (only 3 of 11 recent signups set one,
round 12).

**Evidence.** Simulator playtest, round 23; `apps/mobile/src/app/(tabs)/market.tsx`;
`apps/mobile/src/components/favorite-team-picker.tsx` already exists.

**Impact.** High for guest activation. **Effort.** S, OTA. **Files.**
`apps/mobile/src/app/(tabs)/market.tsx`, `favorite-team-picker.tsx`.

## 5. Show each gift's championship upside on the reveal

**Idea.** After the reel lands, add one line under the value: "Championship odds
23%. Pays 100 SC a share if they win." For low tiers, lean into the longshot:
"Longshot: pays 100 SC a share if they win, 160× today's price." Optionally a
"Next game" chip when the team plays within 48h.

**Why.** Rarity here _is_ championship odds: price = win probability × 100
(`src/lib/services/team-pricing.ts:37`), so Legendary (20 SC+) means a 20%+
favorite and Common means a longshot. Gacha items keep their pull because they
stay useful after the reveal (Pokémon TCG Pocket cards go into decks); our
gift's ongoing use is the season-long rooting interest and the 100 SC payout,
and the reveal never says so. It also makes Common pulls feel like a lottery
ticket without any near-miss tricks.

**Evidence.** Pricing formula in code; Pocket's collection/battle loop
([Nintendo Life review](https://www.nintendolife.com/reviews/mobile/pokemon-trading-card-game-pocket)).
Retention impact unverified until measured; track `daily_share_revealed` →
team page views and follow-on trades of the gifted team.

**Impact.** High (ties the gacha layer to the core stock loop). **Effort.** S, OTA.
**Files.** `apps/mobile/src/components/daily-share-reveal.tsx` (price is already
in the snapshot; odds = price / payout).
**Brand.** "Championship odds", coins only, odds text not green.

## 6. Show championship odds and "why it moved" on team pages

**Idea.** The team page never mentions championship odds (no "odds", "chance" or
probability text in `app/team/[id].tsx`, `team-game.tsx` or `price-chart.tsx`), yet
price is exactly odds × 100. Add under the price: "Championship odds 12% · pays
100 SC a share if they win". On the chart, mark game results, and give the latest
move a reason: "Down 8% after a 3–1 loss; odds 13% → 12%."

**Why.** Two recurring complaints in stock-sim reviews are confusion ("no
tutorial", "how do you play") and suspicion that prices are rigged: players buy,
the price drops, and they assume the game is against them ("at least 80% of the time
when I buy a stock the price immediately plummets", Trading Game Stock Market Sim
review, 2025-09). Our moves have a real, checkable cause (the sportsbook odds after a
game), and saying so turns a suspicion into a sports story. It's also the clearest
way to teach the game's one rule.

**Evidence.** 100 recent US reviews each of four stock and sports sims
(iTunes review feed, pulled 2026-10-27). Keyword counts in Trading Game Stock
Market Sim's last 100: tutorial/confusing 10, pay-to-win/energy 9, rigged/scam 5.
In the sports picks app Sports Predictor: rigged/scam 7. (PredictionStrike's 41
"scam" mentions are about cash withdrawals and don't apply to us.) `team_price_history` already stores `championship_win_probability`
(`src/lib/services/team-pricing.ts:151`).

**Playtest (round 23): the chart can be empty.** The Dodgers page showed "No price
history yet." because the default 1-week range had no rows (baseball prices froze on
Oct 19; see "Found in passing"). Any team whose price hasn't been recorded for a week
hits the same empty box. Fall back to the longest range with data, or draw a flat
line at the current price with "No change this week", never an empty state on a team
that has history.

**Impact.** High (comprehension and trust on the most-visited detail page).
**Effort.** S for the odds line; M for game markers and reasons.
**Files.** `apps/mobile/src/app/team/[id].tsx`, `apps/mobile/src/components/price-chart.tsx`,
`apps/mobile/src/components/team-game.tsx`, `apps/mobile/src/lib/queries.ts`.
**Brand.** "Championship odds", never "title odds"; the loss move is not green.

## 7. Starter portfolio and social trading: copy, tail, react

**Round-18 data first.** Among the 11 players active since 2026-10-02, the **median
player still holds all 1,000 starting SC uninvested** and only 104 SC in teams
(mostly gifts). The core game (owning teams whose prices move) hasn't started for most
active players, so their portfolio barely moves and there's little to come back for.
The fix below doubles as onboarding: right after the first gift, offer "Build my
starter portfolio": one tap spreads, say, 600 SC across the player's favorite team
plus a few others across sports (or copies this week's top real player), with a
preview first.

**Idea.** On any public profile and on the leaderboard, a "Copy portfolio" button:
one server-side order that buys the same team mix, scaled to the coins you choose
(e.g. 200 SC), and shows "Copied from @maya" on your holdings. Players see how many
people copied them; "Copied 10 times" could be a badge. For a brand-new player, offer
it in onboarding as "Start like this week's #1".

**Why.** eToro's CopyTrader made following someone a one-tap action, with public
profiles that show returns, risk and current holdings, and it rewards the people
being copied. Our profiles already show holdings publicly (lesson 2026-10-01: public
gameplay details), so the data is there. It answers the "no tutorial / how do I play"
complaint (round 4) by giving new players a sensible first portfolio in one tap, and
it gives good players status.

**Evidence.** [eToro: CopyTrader explained](https://etoro.com/en-us/copytrader/how-it-works);
[Finder on eToro copy trading](https://www.finder.com/investments/etoro-copy-trading).

**Plus tail and react from the feed (Robinhood Social).** Robinhood's social beta
(March 2026) is a feed of verified trades on identity-checked profiles where people
comment, like, and _place trades straight from the feed_. Our activity feed rows link
to the player and the team but have no actions
(`apps/mobile/src/components/market-activity.tsx`). Add a "Buy too" button that opens
the trade sheet prefilled, one-tap reactions, and show Elite/Legendary gift pulls in
the feed ("Maya pulled a Legendary Dodgers share") as social proof for the gift loop.
([Robinhood newsroom, 2026-03-18](https://robinhood.com/us/en/newsroom/robinhood-social-beta),
[CFOtech](https://cfotech.co.uk/story/robinhood-tests-social-trading-beta-with-verified-users))

**Impact.** High (activation: most active players have not invested yet). **Effort.** M: one atomic RPC that
locks the player and places all buys under the existing trade rules; never a client
loop of separate orders (lesson 2026-10-02 on unknown trade outcomes).
**Files.** new migration (`copy_portfolio` RPC), `apps/mobile/src/app/players/[id].tsx`,
`apps/mobile/src/components/player-header.tsx`, `apps/mobile/src/app/(tabs)/ranks.tsx`.
**Guardrail.** Exclude house accounts from "copy this week's #1" suggestions so the
first thing a new player copies is a real person.

## 8. Ask for ratings at happy moments

**Idea.** Use the native review prompt (`expo-store-review`) after a clear high: an
Elite or Legendary pull, a sale at a profit, a 7-day streak badge, or a team win
that lifted the portfolio. Only for players with 3+ active days; never after a loss
or an error.

**Why.** On 2026-10-27 the App Store lookup shows 0 ratings for v2.1.0 and the Play
listing shows no rating (500+ downloads). The app has no review prompt
(no `StoreReview` in `apps/mobile/src`). Ratings drive both search rank and install
conversion, and Apple caps the system prompt at three showings a year, so timing
matters more than volume.

**Evidence.** [iTunes lookup for id6818886002](https://itunes.apple.com/lookup?id=6818886002&country=us);
[Play listing](https://play.google.com/store/apps/details?id=com.sportystocks.twa).

**Impact.** High for acquisition. **Effort.** S, **native**
(`npx expo install expo-store-review`, store build). **Files.** new
`apps/mobile/src/lib/review-prompt.ts`, `daily-share-reveal.tsx`, `trade.tsx`,
`apps/mobile/src/lib/game.tsx` (celebration events).

## 9. Check the age-rating answers before more gacha work ships

**Idea.** Owner review of the App Store Connect age-rating questionnaire and the
Play IARC answers against what the app now does (share gifts with a case reel,
rarity tiers, championship payouts).

**Why.** Apple's questionnaire defines _simulated gambling_ as "betting or
wagering without using real money" and maps frequent simulated gambling to
**18+**, infrequent to 13+. _Loot boxes_ are defined as randomized items "for
purchase" (9+; Australia 16+). Free gifts are likely not loot boxes, but if the
dormant Shop ever sells openings or coins, they become one: odds disclosure turns
mandatory (Guideline 3.1.1) and some regions rate higher. The 2025 Apple
questionnaire deadline was 2026-01-31; the current answers aren't in the repo
(unverified). The old store text sold the app as "safe for all ages", which a
reviewer could contrast with a case-opening reel.

**Evidence.** [Apple age ratings reference](https://developer.apple.com/help/app-store-connect/reference/age-ratings);
[App Review Guidelines 3.1.1 / 5.3](https://developer.apple.com/app-store/review/guidelines/);
Google Play bars "simulated gambling content" only for apps that show gambling ads
([Play policy](https://support.google.com/googleplay/android-developer/answer/9877032?hl=en)).

**Current state (2026-10-27).** The App Store lists the app as 12+ with
"Infrequent/Mild Simulated Gambling" (old-scale label from the lookup API). Google
Play shows **Everyone**. The two ratings disagree, and a daily case reel plus
leagues may push Apple's answer toward "frequent". Worth one careful pass on both
questionnaires.

**2026 rules (round 8).** All of these target _paid_ random items, so free gifts
stay outside them, but they close the door on ever selling openings:

- **PEGI** (Europe, used by Play's IARC rating there), for games submitted from June
  2026: paid random items default to PEGI 16; daily mechanics that reward returning
  are PEGI 7, but those that _punish_ not returning (e.g. losing progress) rise to
  PEGI 12 ([VGC, 2026-03-12](https://www.videogameschronicle.com/news/all-games-with-loot-boxes-in-them-will-be-rated-minimum-pegi-16-starting-this-summer)).
  A streak that resets to one may count as punishment; freezes and repair (item 21)
  soften it.
- **Brazil** (ECA Digital, Law 15,211/2025, in force March 2026) bans paid loot boxes
  in games minors are likely to use; app stores were the first enforcement phase
  ([Intergame](https://www.intergameonline.com/igaming/news/brazils-eca-digital-reforms-target-gambling-loot-boxes)).
- **Belgium and the Netherlands** treat paid loot boxes as gambling (secondary source,
  [Promise Legal](https://blog.promise.legal/lootbox-regulation-2026-game-studios/)).

**Impact.** Risk reduction (avoids a rejection or forced re-rating). **Effort.** S
(owner, no code). **Files.** None; store consoles.

## 10. Let guests open their first gift before signing up

**Idea.** A guest can already try a first trade and keep it through sign-up. Do the
same for the first gift: a guest on Market sees "Your free share is ready", opens the
reel (Epic+, like every new player's first three), and the share is held for them
until they create an account ("Sign up to keep your Dodgers share").

**Why.** Duolingo's most cited onboarding test moved sign-up behind a first lesson,
and Gina Gotthilf is quoted as saying it raised DAUs about 20%. The gift reel is our
most emotional first minute, but today guests start on Market with no gift
(`apps/mobile/src/app/(tabs)/index.tsx:28`), so the hook arrives only after the
form. With 2 signups a week (round 5), conversion of every install matters.

**Evidence.** [Taplytics on Duolingo's delayed sign-up test](https://taplytics.com/blog/duolingo-ab-test-onboarding);
[Appcues teardown of Duolingo onboarding](https://goodux.appcues.com/blog/duolingo-user-onboarding).

**Impact.** High for sign-up conversion (unverified for us). **Effort.** M–L. The
guest trade is a preview that returns the player to the trade screen after sign-in
(`apps/mobile/src/lib/return-to.ts`), not a stored order. A guest gift needs a
server-side pending draw keyed to an install token, granted on sign-up, so the team
shown is the team received. Cheaper variant: auto-open the reel right after sign-up (item 3).
**Files.** `daily-share-reveal.tsx`, `guest-gate.tsx`, `apps/mobile/src/lib/return-to.ts`,
`apps/mobile/src/app/onboarding.tsx`, new migration for pending draws.

## 11. "Your teams play today" on Home

**Idea.** A strip under the portfolio chart listing today's games for teams you
hold or favorited: matchup, start time, your shares, and what a result typically
does to the price ("A win has moved them +6% on average"). After the game it flips
to the result and the move. Tapping opens the team page's game card.

**Why.** Prediction markets win on live events: Kalshi's sports pages pair the
score with a moving win probability and live order activity, and sports are said to
be most of its volume (vendor claim, unverified). Our prices already react to games
(update every 4h), but Home never says a game is on, so the most emotional moment of
owning a team happens outside the app. The product vision already lists a "Today's
Games" widget. It also gives push (#2) a destination screen.

**Evidence.** [Kalshi live sports review (Legal Sports Report)](https://www.legalsportsreport.com/prediction-markets/polymarket-vs-kalshi/);
[Dune on 2026 World Cup prediction-market volume](https://dune.com/blog/digital-asset-brief-4-prediction-markets-world-cup-fifa);
`docs/product-vision.md`. Round-5 data (last 60 days, price before kickoff vs. 4–30h after): football
win median **+9.8%**, loss **−19.4%**; baseball win +5.3%, loss −5.4% (postseason);
basketball and hockey medians under 1% so far. So the hint should be per sport, and
football Sundays are the big moment.

**Favorite team first.** The strip, score pushes and "Call it" all lean on knowing a
player's team, but only 3 of 11 October signups set a favorite team in onboarding
(round 12). Make it a proper "Who do you root for?" step with a logo grid (still
skippable), and offer it again on Home when a player has none.

**Impact.** Medium–high. **Effort.** M, OTA (the games table and `TeamGameCard`
already exist). **Files.** `apps/mobile/src/app/(tabs)/index.tsx`,
`apps/mobile/src/components/team-game.tsx`, `apps/mobile/src/lib/queries.ts`
(maybe a new `get_my_games_today` RPC via migration).
**Brand.** Green only for an actual gain after the result; the pre-game hint stays neutral.

## 12. Store listing: keywords and accurate release notes

**Idea.** (a) Rework the App Store subtitle/keyword field and Play description
around "sports stock market", "trade teams", "fantasy stock market". (b) Fix the Play
"What's new" line "open a reel across every team you hold": the reel spans every
eligible team and the gift team is random, not one you hold.

**Why.** In the iTunes Search API (a rough proxy for App Store search, not the same
ranking) the app ranks #1 for "sporty stocks" but isn't in the top ~90 for "sports
stock market", "sports stocks", "team stocks", "sports trading game" or "fantasy
stock market". Those results are led by Kalshi, Polymarket and ProphetX (all 17+,
cash). The closest free-to-play-style rival, PredictionStrike (3.9★, 1,764
ratings), is collapsing: 87 of its last 100 reviews are one-star, mostly lockouts
and unanswered support. Its players are looking for somewhere to go; Apple doesn't
allow competitor names in keywords, so win them on the generic terms.

**Evidence.** iTunes Search API queries run 2026-10-27; PredictionStrike review feed;
[Play listing](https://play.google.com/store/apps/details?id=com.sportystocks.twa).

**Positioning (round 17).** Topps BUNT's 2026 reviews are full of free players who
feel squeezed out ("They want you to pay to play now and don't give out coins anymore
like 2025"; 39 of the latest 100 are one-star). Our honest edge is the reverse: free
shares every day and nothing to buy. Lead the listing with it, phrased per the brand
rules (no "play money", no "real money"; "nothing to deposit or withdraw" is allowed).
That audience (lapsed digital-card collectors who follow sports) is also an ad
targeting idea.

**Impact.** Medium. **Effort.** S (owner, store consoles; copy in
`docs/store-listing/`). **Brand.** No league names, no "real money", coins only.

## 13. Pay the invited friend on sign-up

**Idea.** Today both halves of the 25-share invite bonus wait for the friend's first
trade (`complete_referral` in
`supabase/migrations/20261013184919_update_gift_share_multiplier_and_invite_bonus.sql`).
Split it: the friend's 25-share gift opens right after sign-up (their first reel, a
big one), and the inviter's half pays on the friend's first trade, shown meanwhile as
a pending gift ("Sam joined. Your 25 shares unlock when they make a first trade").

**Why.** One referral has ever completed (round 12), and only 6 of 11 October signups
made a first trade, so a bonus gated on the friend's trade rarely pays anyone.
Robinhood's referral famously didn't require the new account to be funded, which one
review calls its main advantage over rivals; referral practitioners argue delayed
rewards get forgotten (opinion). A 2026 field experiment with a mobile game
(66k inviters) found that stricter reward conditions cut invites sent by 77% while
raising acceptance per invite, a volume-vs-quality trade worth testing rather than
assuming (abstract only).

**Evidence.** [Doctor of Credit on Robinhood's referral terms](https://www.doctorofcredit.com/robinhood-fee-free-brokerage-referral-program-get-free-stock-worth-3-150-share-links/);
[SJTU seminar abstract, 2026](https://acem.sjtu.edu.cn/academic/95811.html);
[Viral Loops best practices](https://viral-loops.com/blog/referral-program-best-practices-in-2025/).

**Impact.** Medium (growth, small base). **Effort.** S (split the grant in a new
migration; the reveal already supports referral gifts). **Files.** new migration
replacing `complete_referral` and the redeem path, `apps/mobile/src/app/players/invite.tsx`
copy ("arrives after your first trade" changes).
**Guardrail.** Paying the friend at sign-up invites alt-account farming; keep the
inviter's half gated on a first trade, cap pending invites, and keep gifts unsellable
for their first day if abuse shows up.

## 14. Daily quests, kickoff gift and featured matchup

**Idea.** Three small daily quests that rotate (check a team that plays today, make a
trade, look at a friend's portfolio, open the market movers), each one minute.
Finishing all three earns a bonus gift that unlocks at **kickoff of today's biggest
game**, so there's a second reason to open the app that day. Add occasional
"double gift" windows during big slates (football Sunday afternoons) as events.
Monthly: finish 20 daily quest sets for a collectible badge.

**Featured matchup (rate-up).** Gacha "banners" raise one item's odds for a limited
window. Ours: on a marquee game day, both teams in the featured game are 3× as likely
in that day's gifts, shown in the tier-odds line (item 17) and the reel. It ties the
gift to the game everyone's watching and needs no new currency. The genre's
counter-trend is worth copying too: keep it a boost with a visible ceiling, not
scarcity ([HostedGG on anti-FOMO banners](https://hostedgg.com/blog/gacha-guaranteed-selector-banner-anti-fomo-culture),
[Game Developer on FOMO](https://www.gamedeveloper.com/design/how-video-games-abuse-the-fear-of-missing-out)).

**Why.** Our challenges are weekly only; the only daily action is opening the app.
Duolingo uses Daily Quests to stretch sessions and vary what people do, chests that
unlock hours later to pull a second visit (Early Bird and Night Owl), and timed
windows (Saturday Happy Hour) to break routine. Ours can ride the sports schedule,
which Duolingo doesn't have: football moves prices ±10–19% (round 5).

**Evidence.** [Deconstructor of Fun on Duolingo's quests, chests and windows](https://www.deconstructoroffun.com/blog/2025/4/14/duolingo-how-the-15b-app-uses-gaming-principles-to-supercharge-dau-growth)
(analysis, no lift figures); [uxdesign.cc on graded quests and chests](https://uxdesign.cc/duolingo-analyzing-all-engagement-and-retention-techniques-3e73b79120cf).

**Impact.** Medium–high once push (#2) exists to announce the kickoff gift.
**Effort.** M (quests reuse `track_game_progress`; a daily key alongside the weekly
one). **Files.** game-progress migration, `apps/mobile/src/components/game-progress.tsx`,
`gift-button.tsx`.

## 15. Home-screen widget and game-day Live Activity

**Idea.** (a) A small home and lock-screen widget: streak flame, "gift ready" dot,
portfolio value and today's change. (b) On game days, a Live Activity for a team you
hold: score, time left, and your stake ("4 shares · 31 SC"), ending with the result
and the price move once the price updates.

**Why.** A widget is a reminder that doesn't spend a push. Duolingo shipped a
lock-screen streak widget; it published no lift figure, and a secondary summary
describes widgets as a "live reminder channel" (unverified). Live Activities are where
sports apps live during games, and football moves our prices ±10–19% (round 5), so the
game is the moment to be on the lock screen. `expo-widgets` (SDK 57) builds both
from Expo UI components.

**Evidence.** [Duolingo: widget feature](https://blog.duolingo.com/widget-feature);
[Expo widgets docs, v57](https://docs.expo.dev/versions/v57.0.0/sdk/widgets.md);
[Expo blog on widgets and Live Activities](https://expo.dev/blog/ios-widgets-and-live-activities-in-expo).
The docs' status labels disagree (stable in an SDK 56 post, alpha on the latest page),
so check before building.

**Impact.** Medium. **Effort.** M (widget) to L (Live Activity with push updates),
**native**; ship in the same store build as push (#2). **Files.** `apps/mobile/app.json`
(plugin), a new `apps/mobile/widgets/` target, the score-push sender from #2.

## 16. Daily Draft: a spin-and-pick portfolio game to share

**Idea.** A daily mini-game, playable by guests and on the website: spin five times;
each spin lands on a random sport and price tier and shows three teams; pick one.
Your five picks form a "draft portfolio" that is tracked for the week against
everyone else's, using real prices. At the end you get a share card ("My draft is
+14% this week, beat it"), and signing up turns the draft into real holdings with a
starter gift. One draft a day, no respins for coins, no ads.

**Why.** The breakout sports games of 2026 are spin-and-draft games: on 2026-10-27,
82-0 (basketball, 4.8★, 14.7k ratings, released June 2026) is #1 in Sports games,
All Dubs (football, same studio) #6, and 20-0 (multi-sport) #27. They are free,
rated 12+ or 4+, quick, and built to share results. Their reviews also show how to
lose that goodwill: in 82-0's latest 50 reviews, 28 are one-star and 20 mention ads,
largely about paid respins turning strategy into luck. 20-0's one-stars accuse the
randomizer of favouring certain teams. So: honest odds, no paid respins.

**Evidence.** iTunes top-free Sports games chart (genre 7016) and lookups,
2026-10-27; review feeds for [82-0](https://apps.apple.com/us/app/id6780195090) and
[20-0](https://apps.apple.com/us/app/id6778259127).

**Impact.** Medium–high for acquisition (shareable, guest-playable, SEO page on the
website). **Effort.** M–L. **Files.** new screen in `apps/mobile/src/app/`, a page
under `src/app/` for the web version, a drafts table (migration, RLS) and a weekly
scorer cron in `src/app/api/cron/`; reuse `share-card.tsx`.
**Brand.** Coins only, sport names not league names; the share card follows the
brand book.

## 17. Disclose odds by tier before opening

**Idea.** Under the reel before "Open", show the live tier split of today's pool:
"Legendary 5% · Elite 5% · Epic 20% · Rare 30% · Common 40%", each in its tier
color, with a "How gifts work" sheet (uniform draw, 0.50 SC floor, first three
gifts Epic+, value fixed at award).

**Why.** The current line "Every team has the same 1 in N chance" is honest but
hides what players care about (how likely a Legendary is). Not required for free
gifts, but it is the industry norm for paid ones, and almost nobody does it well:
only 1 of 75 UK top-grossing games showed odds automatically on the purchase
page. Transparency fits the brand and pre-empts the compliance work in item 9.

**Evidence.** [Xiao, Henderson & Newall 2023, PLOS ONE via ITU](https://pure.itu.dk/en/publications/what-are-the-odds-poor-compliance-with-uk-loot-box-probability-di/);
Apple 3.1.1 quoted above.

Round 11: the new pack-ripping apps climbing the 2026 charts (Stadium Vault, Tilt
Rips, Packz; all 17+ and cash-based) lead their store descriptions with odds, e.g.
Stadium Vault: "We publish the probability of hitting cards of every rarity before
you buy". Transparency is now a selling point, not just compliance.

Collectors already distrust "random": BUNT reviewers say they screen-record
openings to catch "missing hits" and that "the pulls are not random, you will get
more duplicates" (round 17, [BUNT reviews](https://apps.apple.com/US/app/id514398862)).

**Prove it afterwards too.** NBA Top Shot lost trust when a prize draw was quietly
re-sorted by account ID and had to compensate players
([The Block](https://www.theblock.co/amp/post/94252/nba-top-shot-legendary-drop-issues),
[Top Shot blog](https://blog.nbatopshot.com/posts/december-2025-mailbag)). A monthly
"gifts by tier" line on the website (e.g. "October: 412 gifts, 3.8% Legendary")
shows the draw is what it says.

**Impact.** Medium (trust, and makes a Legendary feel earned). **Effort.** S–M:
add per-tier counts to the snapshot in `grant_share_opening` (new migration), render
in the reveal. **Files.** new `supabase/migrations/*_update_grant_share_opening_tier_counts.sql`,
`apps/mobile/src/components/daily-share-reveal.tsx`, `apps/mobile/src/lib/game.tsx`
(`DailyShare` type), `packages/brand/src/rarity.ts` (tier thresholds shared with SQL).

## 18. Let the tier color arrive before the team

**Idea.** In the last ~700 ms of the spin, tint the marker and reel backdrop in the
landing tier's color; on landing, the glow uses the tier color (not trophy-soft for
everyone), and Epic+ confetti uses the tier color. Legendary adds a brief
full-card flash.

**Why.** The genre's shared grammar is cool/quiet for low rarity, warm/gold for top,
and "the color arrives before the item", so players read the outcome a beat
early and the payoff lands twice. Today the glow is `c.trophySoft` for every tier
and confetti is trophy plus grays (`daily-share-reveal.tsx:365`, `:521`), so a
Legendary and a Common land almost the same way apart from haptics.

**Evidence.** [Gacha reveal color conventions (blog, unverified)](https://hostedgg.com/blog/gacha-pull-reveal-color-culture);
ZZZ blue/purple/gold signals ([GameWith](https://gamewith.net/zenless-zone-zero/46255));
[Roblox devforum on escalating effects](https://devforum.roblox.com/t/how-can-i-make-rare-drops-feel-more-satisfying-to-get/3743045).

**Impact.** Medium. **Effort.** S, OTA. **Files.** `daily-share-reveal.tsx`.
**Brand.** Tier colors already exclude green and red; keep it that way.

## 19. Bad-luck protection ("lucky meter")

**Idea.** After the three Epic+ starter gifts the draw is uniform, so Epic+ is
~30% and a run of five gifts with no Epic+ happens about 13% of the time.
Guarantee Epic+ on the 5th consecutive gift without one, and show the meter on
the gift inbox ("Epic or better in 2 more gifts"). Disclose it in the "How gifts
work" sheet.

**Why.** Every big gacha has a visible guarantee (Star Rail: 4-star every 10 pulls,
5-star by 90; Pocket: Pack Points to pick a card). A visible meter is itself a
return reason, and it caps the worst streaks that make a daily gift feel pointless.

**Evidence.** [Star Rail pity explainer](https://afkgaming.com/mobileesports/guide/honkai-star-rail-pity-system-explained-rates-soft-pity-hard-pity-and-more);
[Pocket Pack Points as pity (GameWith)](https://gamewith.net/pokemon-tcg-pocket/48555).
Live pool on 2026-10-27 (84 teams): Legendary 3, Elite 3, Epic 22, Rare 25,
Common 31, so Epic+ is 33% and five misses in a row is 0.67^5 ≈ 13%. Of 45 gifts
ever opened, 19 were Common.

**Impact.** Medium. **Effort.** M (server counter in `grant_share_opening`, inbox UI).
**Files.** new migration, `apps/mobile/src/components/gift-button.tsx`,
`daily-share-reveal.tsx`, `apps/mobile/src/lib/game.tsx`.

## 20. Trade up: five gifted shares for one rarer gift

**Idea.** Pick five shares you got from gifts that share a tier (say five Commons)
and trade them in for one gift drawn from the next tier up, revealed on the reel.
The odds are exact and shown before you commit ("1 of the 25 Rare teams, each 4%").
Commons are worth under 2 SC each and Rares 2–5 SC, so the swap is roughly
value-neutral; the fun is the second reveal.

**Why.** Gifts skew Common (19 of 45 so far, round 5), and a pile of sub-2 SC shares
is the least exciting thing in a portfolio. CS2's trade-up contract (ten skins of one
grade → one of the next) gives low pulls a purpose and is fully deterministic about
the odds; Topps BUNT (the closest sports analogue: free daily packs, set awards, cards
that score in real games) lets collectors combine cards into rarer ones.

BUNT reviewers' most repeated pack complaint is duplicates; a trade-up gives them a use.

**Evidence.** [SteamDB trade-up guide (odds formula)](https://steamdb.com/en/articles/cs2-trade-up-contract-guide);
[Topps BUNT App Store listing](https://apps.apple.com/US/app/id514398862);
[Beckett on BUNT's evolution](https://www.beckett.com/news/the-continued-evolution-of-topps-bunt/).

**Impact.** Medium. **Effort.** M (one server function that checks the five inputs
came from gifts, removes them and grants the opening under the player lock).
**Files.** new migration, `daily-share-reveal.tsx` (a trade-up source label),
a picker on the gift inbox or `achievements.tsx`.
**Policy.** No purchase anywhere in the loop, so not a loot box. Only gifted shares
qualify, so it can't turn coins into openings.

## 21. Streak freeze and repair

**Idea.** Missing a day resets the streak to one (`docs/game-layer.md`). Give one
freeze for every 7 days of streak, hold at most two, and spend one automatically
on a missed day. Show the freezes on the streak chip and in Your game.

**Why.** Long streaks are the most valuable players we have, and one bad day wipes
them. Duolingo measured a +0.38% lift in daily active learners just from letting
people hold two freezes instead of one. That is small per change but it compounds
on the top of the funnel, and it costs nothing in coins.

**Repair too.** Duolingo also lets people win back a lost streak (a limited event
let 30+ day streaks be restored by three lessons in a row; details vary by source).
For us: if a 7+ day streak breaks, opening the app on each of the next two days
restores it. Pair with an evening "streak saver" push.

**Escalate the daily reward.** Today every open pays a flat 5 SC. Manifold (a
play-money prediction market) scales its daily streak bonus from about 5 to 25 mana a
day ([pm.wiki guide](https://pm.wiki/fr/learn/manifold-markets-explained), secondary),
and social-casino calendars pay a bigger prize every fifth check-in (round 3). Ours:
day 7 of a streak makes that day's gift a ×2. Manifold's own users call streak counters
polarizing for lapsing players, which is one more reason to pair escalation with
freezes.

**Keep the streak easy.** Duolingo's biggest measured streak win came from making it
take one lesson instead of the full daily goal: +3.3% day-14 retention, +1% DAU.
Ours already only needs an open; keep it that way when daily quests arrive.
([Duolingo: improving the streak](https://blog.duolingo.com/improving-the-streak/))

**Evidence.** [Duolingo: how the streak builds habit](https://blog.duolingo.com/how-duolingo-streak-builds-habit);
[Duolingo: improving the streak](https://blog.duolingo.com/improving-the-streak).

**Data (round 5).** No player has passed a 6-day best streak; the 3 who reached
3+ have all lapsed. Freezes matter once push brings people back; ship after push (#2).

**Impact.** Medium (later). **Effort.** M (server-side in the game sync; the device clock
must never mint a freeze). **Files.** game sync migration (`record visit` logic),
`apps/mobile/src/components/game-progress.tsx`, `apps/mobile/src/app/achievements.tsx`.

## 22. Friend streaks, friend picks and sending a share

**Idea.** Share a streak with up to five friends you follow: both open the app (or
finish a daily quest) each day to keep it. Show the pair's streak on both profiles
and in the friends leaderboard.

**Why.** Duolingo reports that learners with at least one Friend Streak are 22% more
likely to complete their daily lesson, rising with more streaks (correlational,
company figure). They capped it at five slots after finding that bigger friend
lists helped too few people, and they treated the first invite as the biggest
hurdle. That maps straight onto our invite flow and the 25-share bonus: a friend
streak gives the invite a reason beyond the reward.

**Evidence.** [Duolingo: product lessons from Friend Streak](https://blog.duolingo.com/product-lessons-friend-streak/);
[Duolingo: Friend Streak launch](https://blog.duolingo.com/friend-streak/).

**Also: a friend-pick (Pocket's Wonder Pick).** In Pokémon TCG Pocket you can take
one card, face down and at random, from a pack another player recently opened;
friends' packs get reserved slots, and you can add the opener as a friend afterwards.
Ours: when someone you follow pulls an Elite or Legendary, you get one free pick from
five face-down teams on their reel (one pick a day). It turns a friend's lucky pull
into your reason to open the app, and it's a friend-adding path for strangers.
([Serebii](https://serebii.net/tcgpocket/wonderpick.shtml),
[Pokémon.com guide](https://www.pokemon.com/us/strategy/a-guide-to-collecting-cards-and-using-wonder-picks-in-pokemon-trading-card-game-pocket))

**And: send a spare share (Monopoly Go's sticker gifting).** Monopoly Go turns
duplicate stickers into a social currency: players send spares to friends or
propose trades, gold stickers trade only during "Golden Blitz" events, and whole
Facebook groups exist to match supply and demand. One analyst argues Scopely
"outsourced its retention layer" to players (opinion; its ~$200M/month figure is
secondary and unverified). Ours: once a day, send one share that came from a gift to
someone you follow, or to an invite link (the share waits for them at sign-up).
Limit it to gifted shares, one a day, mutual follows, so it can't farm coins across
alt accounts.
([Tech Insider analysis](https://tech-insider.org/monopoly-go-sticker-economy-mobile-monetization/),
[Dexerto guide](https://www.dexerto.com/monopoly-go/sticker-album-end-monopoly-go-2784190))

**Impact.** Medium (grows with the player base). **Effort.** M–L. **Files.** new
migration (pair streak table, RLS), `apps/mobile/src/app/players/invite.tsx`,
`profile-header.tsx`, `apps/mobile/src/app/(tabs)/ranks.tsx`.

## 23. Team collection ("set") per sport

**Idea.** A collection page: a grid of every team per sport, lit if you've ever
unboxed or owned it, with tier borders. Completing a sport, or every Legendary
this season, earns a badge with a gift. Duplicates gain meaning ("3× Dodgers").

**Why.** Collection completion is the long-tail chase in pack games: there is
always a rarest card you're missing. It also nudges diversification across sports,
which the "two sports" challenge already rewards.

**Evidence.** Social casinos pair daily bonuses with collections (Royal House Slots;
Liquid and Grit calls bonus systems "cheap to implement" with large reach:
[report](https://www.liquidandgrit.com/wp-content/uploads/2017/04/Liquid-and-Grit_Product-Report_April-2017.pdf), dated 2017);
[Pocket critique on rotating "rarest" chase (Mechanics of Magic)](https://mechanicsofmagic.com/2025/05/22/critical-play-games-of-chance-and-addiction-claire/);
Pocket review ([Shacknews](https://shacknews.com/article/142323/pokemon-tcg-pocket-review-score)).

**Season album.** Frame it like Monopoly Go's sticker albums: each sport's season is
an album that closes at the championship, with a set reward for completing a
division or conference. The deadline is real (the season ends), so it needs no
invented scarcity.

**Impact.** Medium–high for week-2+ retention (unverified). **Effort.** M–L.
**Files.** new screen under `apps/mobile/src/app/`, `achievements.tsx`, badge
migration, data from `game_rewards.share` snapshots.

## 24. Free daily "Call it" pick

**Idea.** One free call a day on a marquee game ("Who wins: Dodgers or Yankees?").
Correct calls build a "hot hand" streak; streaks of 3, 7 and 15 earn gift openings.
No coins are staked. Results post to the activity feed.

**Why.** Pick'em streaks are the standard free-to-play sports hook (HotTakes ties
streak length to prize tiers and pushes when a streak is at risk; white-label
pick'em vendors sell one-pick-at-a-time streak modes). It gives non-traders a daily
reason to open the app on days their teams don't play, and it teaches which games
move prices.

**Evidence.** [HotTakes (Android Headlines)](https://www.androidheadlines.com/2026/03/hottakes-turns-your-sports-knowledge-into-a-competitive-mobile-game.html);
[Neopoly pick'em streak mode](https://neopoly.com/product/pick-em).

Keep it one tap, like the pick'em apps' "more or less" flow that reviewers say takes
under a minute to enter ([Stokastic comparison](https://www.stokastic.com/articles/dfs-strategy/prizepicks-vs-underdog-vs-sleeper)).

**Impact.** Medium. **Effort.** M–L (picks table, settlement from `games`, UI).
**Policy.** With no stake it reads as a contest (Apple: infrequent contests 4+,
frequent 13+). Staking coins on a pick would be _simulated gambling_ (frequent: 18+),
so never let players wager coins on a single game.
**Files.** new migration, Home card, `src/app/api/cron/sync-games/` for settlement.

## 25. Leagues: weekly cohorts and private friend leagues

**Idea.** Ranks has week/all-time and everyone/following views
(`apps/mobile/src/app/(tabs)/ranks.tsx`). Add leagues: each Monday, group weekly
actives into leagues of about 30 by similar portfolio size; top 5 move up a
division, bottom 5 move down, top 3 earn gift openings. Divisions could reuse the
rarity names (Common league → Legendary league) and colors.

**Why.** A single global board is unwinnable for almost everyone once the player base grows; a
30-person room makes rank reachable every week and gives Sunday a deadline.
Duolingo's leaderboard test raised both lessons started and lessons completed and
shipped to everyone. Stock-sim competitors use the same idea: Fantasy Sharks runs
weekly head-to-head portfolio matchups, Trader Rush resets daily boards.

**Evidence.** [Duolingo experiments blog](https://blog.duolingo.com/improving-duolingo-one-experiment-at-a-time);
[Fantasy Sharks listing](https://apps.apple.com/us/app/id6443992160);
[Trader Rush listing](https://apps.apple.com/us/app/trader-rush/id6759509345).
**Duolingo's shape.** Rooms of about 30, ranked by weekly XP; roughly the top 7–10
promote and the bottom 5 demote (exact counts vary by tier and source); the top
division feeds an occasional tournament. Our equivalent of XP should be weekly
return %, so a small portfolio can win.
([Duolingo leagues blog](https://blog.duolingo.com/duolingo-leagues-leaderboards/))

**Parked by round-5 data:** WAU is 4, so 30-player rooms can't fill. Revisit public
leagues above ~60 weekly actives; private friend leagues can come earlier.

**Private friend leagues.** The same room, but invite-only: create a league, share a
code (reusing the invite links in `apps/mobile/src/app/i/[code].tsx`), see weekly
standings and a feed of members' trades and gift pulls. Sleeper credits its
retention largely to in-league chat; its CEO's line is that "people don't really
leave group chats". A league feed (no free-text chat at first, to avoid moderation
work) gets most of that pull and feeds the 25-share invite bonus.
[Bloomberg on Sleeper](https://www.bloombergquint.com/business/andreessen-klay-thompson-bet-on-fantasy-sports-app-sleeper),
[TechCrunch on Sleeper's chat-first design](https://techcrunch.com/?p=1868752).

**Impact.** Medium–high (private leagues also drive invites). **Effort.** L (league
assignment job, new tables with RLS, Ranks UI); private leagues can ship first. **Files.** new migrations, new cron in `src/app/api/cron/`,
`apps/mobile/src/app/(tabs)/ranks.tsx`, `src/lib/services/calculate-rankings.ts`.
**Policy.** Apple rates _frequent contests_ 13+ ([age ratings](https://developer.apple.com/help/app-store-connect/reference/age-ratings));
fold into item 9.

## 26. Sound for the reel

**Idea.** Soft ticks synced to the existing per-slot selection haptics, plus a
landing sting per tier (silent for Common, richer from Epic). Respect the ringer
switch and add a sound toggle in settings.

**Why.** Pocket's art director said they paid particular attention to sound
because players open packs daily. The app ships no audio module today
(`apps/mobile/package.json` has no `expo-audio`), so the reel is haptics-only.

**Evidence.** [GoNintendo on Pocket sound design](https://gonintendo.com/contents/40485-pokemon-trading-card-game-pocket-dev-on-why-sound-design-is-key-to-a-satisfying).

**Spec (round 19).**

- `expo-audio` (SDK 57) defaults to `playsInSilentMode: true`, so sounds would play
  with the ring/silent switch on. For UI effects call `setAudioModeAsync({
playsInSilentMode: false, interruptionMode: 'mixWithOthers' })` so the switch is
  respected and podcasts and music keep playing
  ([Expo audio docs, v57](https://docs.expo.dev/versions/v57.0.0/sdk/audio.md)).
- Preload one short tick and five tier stings; replay with `seekTo(0)` then `play()`
  (players don't rewind on their own).
- Tick on the same slot crossings as the haptic, but throttle both during the fast
  first second. Apple's guidance is that haptics need a clear cause and effect and
  that overuse dulls them ([HIG: Playing haptics](https://developer-mdn.apple.com/design/human-interface-guidelines/patterns/playing-haptics)).
- Haptic ladder on landing, each tier distinct and consistent: Common light impact,
  Rare medium, Epic success, Elite success + heavy (today's behavior), Legendary
  success + two heavy. Richer custom patterns (Core Haptics) would need a library
  beyond `expo-haptics`, which only exposes impact, notification and selection.

**Impact.** Medium. **Effort.** M, **native** (needs `npx expo install expo-audio`
and a store build). **Files.** `daily-share-reveal.tsx`, settings in `apps/mobile/src/app/(tabs)/profile.tsx`, `app.json`.

## 27. "Open all" for a queue of gifts

**Idea.** When the inbox holds 3+ gifts, offer "Open all": a quick grid of face-down
tiles that flip in order, rarest last, then one summary ("+7 shares, 1 Legendary").

**Why.** Players returning after a few days, or after a challenge sweep, sit through
one 6-second reel per gift. Pack games reveal multi-pulls in one sequence with the
best saved for last.

**Evidence.** Genre convention (10-pull summaries in Star Rail/Genshin). Round 5: 15 earned
challenge/badge gifts sit unseen, mostly with lapsed players.

**Impact.** Low–medium. **Effort.** M. **Files.** `daily-share-reveal.tsx`, gift inbox in
`apps/mobile/src/app/(tabs)/index.tsx`.

---

## Duolingo benchmark (round 6)

Requested by the owner as a priority comparison. How each Duolingo mechanic maps
to what we have, and what we'd change:

| Duolingo                                                                                         | Sporty Stocks today                                         | Change                                                                                              | Item     |
| ------------------------------------------------------------------------------------------------ | ----------------------------------------------------------- | --------------------------------------------------------------------------------------------------- | -------- |
| Streak extended by one lesson (+3.3% D14 when they split it from the daily goal)                 | Streak extended by one open                                 | Keep it this easy                                                                                   | 21       |
| Streak Freeze (earned/bought), repair window, streak-saver push                                  | Missing a day resets to 1; no freeze, repair or push        | Earned freezes, 2-day repair for 7+ streaks, evening saver push                                     | 21, 2    |
| Leagues: ~30 per room, top promote, bottom demote, weekly                                        | Global or friends board, week or all-time                   | Cohort leagues on weekly return %; parked until ~60 WAU                                             | 25       |
| Daily Quests + Monthly badge                                                                     | Six weekly challenges, no daily goal                        | Three rotating daily quests, monthly badge                                                          | 14       |
| Chests that unlock hours later; XP boosts; Happy Hour windows                                    | Daily share gift (reel), gift multipliers                   | Bonus gift unlocks at kickoff; "double gift" windows on big slates                                  | 14       |
| Duo's guilt-trip push voice; "we'll stop these for now" after silence                            | No push at all                                              | Sports-desk voice, no guilt (teen audience); same stop rule                                         | 2        |
| Lesson before sign-up (~20% DAU, quoted)                                                         | First trade before sign-up                                  | Also the first gift reel before sign-up; auto-open it after sign-up                                 | 3, 10    |
| Friend Streaks (+22% daily completion, correlational), Friend Quests                             | Follows, friends board, 25-share invite bonus               | Friend streaks up to 5; a shared weekly friend challenge later                                      | 22       |
| Fun without stakes: XP and gems matter via social comparison, loss aversion and variable rewards | Coins matter via real sports outcomes and the 100 SC payout | Our stake is stronger than Duolingo's; surface it (items 5, 6, 11) instead of adding new currencies | 5, 6, 11 |

**Mascot.** Duolingo's owl carries its notifications and social media. Our brand is
minimal (Robinhood/Wealthsimple) with no mascot; a personality in copy is enough.
Don't add a character.

## Found in passing (fixes, not research)

Spotted during the rounds; outside this backlog's scope but worth a quick fix.

- **URGENT (found 2026-10-27, playtest): baseball prices frozen since 2026-10-19.**
  `team_price_history` has no baseball rows after 2026-10-19 12:01 UTC, while football,
  basketball and hockey updated at 08:00 UTC today. The World Series is live (Brewers
  lead the Rays 3–0 after a 10–1 win; next game 2026-10-28 00:00 UTC), yet the Brewers
  still trade at 55.74 SC (58.7%) and the Rays at 39.26, so buying the near-certain
  champion is close to free coins (11 Brewers/Rays buys since Oct 19). Eliminated
  teams stay tradable at stale prices (Dodgers 7.25 SC, last row Oct 15; Guardians
  6.92), which pays 0 at settlement. At 5 SC and up they count as **Epic**, so they can
  be drawn as a new player's guaranteed "Epic-first" gift: the gift pool only checks
  that the sport has games within ±7 days. The Dodgers team page shows "No price
  history yet." because the 1-week window is empty. `sport_settings` has baseball
  active. Cause not investigated (odds feed, API quota or the update-prices code).
  Needs an owner decision on locking baseball trading and gifts until it's fixed,
  plus the season payout as soon as the Series ends. Related, seen in the playtest:
  Market's "Trending today" leads with the Braves "+47.91%" beside "L 1-4 vs LAD,
  Final · Oct 7" (eliminated, 20 days old), and the sign-up wall's team strip opens
  with LAD, ATL and CLE. Trending and marquees should skip teams whose season is over.

- **[Fixed 2026-10-27, uncommitted]** **Usernames built from emails are public.** Accounts created before 2026-10-01 got
  `user_` + the first 10 characters of their email's local part + an id fragment
  (`supabase/migrations/20260403142943_create_user_profile_trigger.sql:19`). Several
  appear on the website's public weekly leaderboard, which effectively shows part of
  their email address. Suggest renaming un-customized legacy usernames to the newer
  id-only pattern (`20261001195441_add_player_onboarding_and_avatar_profiles.sql:55`)
  via a migration, after an owner decision. Done in session "Hide email fragments in
  legacy usernames": 84 players renamed with the owner's approval, migration
  `20261027151727_update_users_rename_email_derived_usernames.sql` applied.
- **[Fixed 2026-10-27, uncommitted]** **Website "Moving today" ignores the 0.50 SC floor.** `src/app/page.tsx:88` sorts
  every team by move size, so on 2026-10-27 it showed teams at 0.11, 0.42 and 0.20 SC.
  The brand rule sets the floor for app Trending and Home movers; the website list
  is the same kind of surface. The shared selector in `apps/mobile/src/lib/market-movers.ts`
  already applies it. Done in session "Apply the 0.50 SC floor": shared
  `TRENDING_MIN_PRICE` in `packages/brand/src/movers.ts`, used by app and website.

- **"Cashed out" on the sale screen.** A profitable sale's headline reads "Cashed out
  on the {team}." (`apps/mobile/src/app/trade.tsx:263`). The brand rules say never
  "cash" for amounts. Something like "Sold the {team} for a gain." fits. (The
  "No cash deposits or cash winnings" explainers at `trade.tsx:388` and
  `(tabs)/market.tsx:112` are disclaimers; the rule's suggested wording is
  "nothing to deposit or withdraw".)

## Guardrails (apply to every item)

- **No engineered near-misses.** Reel fillers are drawn uniformly from the real pool
  (`loadReel`), so a Legendary next to the marker happens at its true rate. Keep it
  that way: don't bias neighbours of the winning slot toward high tiers. Near-miss
  shaping is the most criticized case-opening technique and would undercut odds
  disclosure.
- **Never sell openings.** Free gifts sit outside the loot-box rules. Any paid path to
  an opening (coins bought with money included) triggers Guideline 3.1.1 odds
  disclosure, PEGI 16 in Europe, a ban for minors in Brazil and illegality in Belgium
  and the Netherlands (item 9).
- **Celebrate like a game, not a broker.** Robinhood's confetti and its
  "scratch off" free-stock reveal were cited by Massachusetts regulators, ending in
  a $7.5M consent order in 2024 ([CNBC](https://www.cnbc.com/2021/03/31/robinhood-gets-rid-of-confetti-feature-amid-scrutiny-over-gamification.html),
  [Venable](https://velaw.com/insights/game-over-robinhood-pays-7-5-million-to-resolve-gamification-securities-violations)).
  Our coins have no cash value, so that rule doesn't bind us, but the press frame does:
  keep the game layer clearly a game (trophy yellow, rarity, gifts), not a pitch to
  trade more.
- **No pay-to-win if monetization comes.** Pay-to-win and "energy" gates are a top
  complaint in stock-sim reviews (9 of the last 100 in Trading Game Stock Market Sim). Anything sold
  should be cosmetic or convenience, never coins or better odds.
- **House accounts and rewards.** House accounts are treated like players by owner
  decision (2026-10-13). If leagues or picks start paying gifts for rank, keep house
  accounts out of reward-paying placements so real players never lose a reward to one.
- **Brand.** Coins only, no league names, "championship odds", green for gains only,
  trophy yellow for the game layer.
