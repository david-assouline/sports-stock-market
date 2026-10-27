# Product R&D log

One dated entry per round. Rotation: 1 case-opening/gacha · 2 trading sims and
broker apps · 3 prediction markets, fantasy, social casinos · 4 store signals and
reviews · 5 our own data (read-only) · 6 simulator playtest.

---

## 2026-10-27 — Round 1: case-opening and gacha

**Looked at.** Our reveal (`apps/mobile/src/components/daily-share-reveal.tsx`),
rarity tiers (`packages/brand/src/rarity.ts`), the gift draw
(`supabase/migrations/20261027013752_update_grant_share_opening_epic_first_gifts.sql`),
pricing (`src/lib/services/team-pricing.ts`). Web: Star Rail/Genshin pity, CS2 reel
commentary, Pokémon TCG Pocket (daily packs, Pack Points, sound design), gacha reveal
color conventions, Xiao et al. 2023 on odds disclosure, Apple Guideline 3.1.1 and
5.3, Apple's age-rating reference, Google Play's gambling policy.

**Learned.**

- Rarity is championship odds in disguise: price = probability × 100, so a Legendary
  is a 20%+ favorite and a Common a sub-2% longshot. The reveal never says what the
  share can pay, and that is the cheapest, most on-brand upgrade available.
- The draw is uniform over eligible teams; the UI says "same 1 in N chance" but not
  the tier odds. After the three Epic+ starters, Epic+ is roughly 30% (per the
  rarity.ts comment; to verify with data), so five gifts without one happens about
  17% of the time and nothing protects against it.
- Every tier lands with the same trophy-soft glow; only haptics, pulse and confetti
  count change. The genre convention is that tier color arrives before the item.
- No audio dependency in the app; sound would need a native build.
- Policy: Apple's loot-box rules apply to items "for purchase"; free gifts are likely
  outside them. Apple defines simulated gambling as wagering without real money, with
  frequent use rated 18+. Whether the current questionnaire answers match the app
  is unverified. Google's "no simulated gambling" line applies only to apps showing
  gambling ads.
- Research quality: most CS2 near-miss writing is SEO spam; no peer-reviewed source
  for the slowdown effect turned up. Xiao et al. is solid (only 1.3% of UK
  top-grossing games showed odds automatically).

**Backlog changes.** Created with 8 items; top three: championship upside on reveal,
age-rating check, tier-odds disclosure.

## 2026-10-27 — Round 2: trading sims and broker apps

**Looked at.** Our onboarding (`apps/mobile/src/app/onboarding.tsx`, `account-form.tsx`),
Ranks (`ranks.tsx`), notification and email plumbing (none for players), the cron
schedule (`vercel.json`: prices every 4h). Web: Robinhood's price alerts and the
confetti/scratch-card history, Wealthsimple notification settings, stock-sim
competitors (Fantasy Sharks, Trader Rush, Investor Arena), push benchmarks (Pushwoosh,
Airship), iOS provisional authorization, Duolingo's leaderboard, streak freeze and
notification-bandit work.

**Learned.**

- The app has no push notifications and no player email. Daily gifts, streaks and
  weekly challenges all depend on the player remembering to open the app. This moved
  straight to #1.
- iOS provisional authorization (no prompt, quiet delivery) is in `expo-notifications`
  types, so the first pushes can arrive without risking a "Don't Allow".
- Prices update every 4 hours, so a "your team won, shares up 12%" push can hang off
  the existing price cron.
- Streaks reset on any missed day; there's no freeze. Duolingo's measured effect from
  freezes is small (+0.38% DAU) but cheap.
- Ranks is global or friends, week or all-time. Cohort leagues (Duolingo) or weekly
  head-to-head (Fantasy Sharks) make rank achievable; needs weekly-active counts to size.
- Robinhood's scratch-off free stock is the same mechanic as our gift; regulators cited
  it (Massachusetts, $7.5M consent order in 2024). No direct rule applies to a game
  with no cash value, but it's a framing guardrail.
- Source quality: Airship's "3x retention" and the Duolingo leaderboard effect sizes are
  secondary; the Duolingo blog and KDD paper are primary.

**Backlog changes.** Added push notifications (#1), streak freeze (#4) and weekly
leagues (#7); added a celebration-framing guardrail; renumbered to 11 items.

## 2026-10-27 — Round 3: prediction markets, fantasy, social casinos

**Looked at.** Home's composition (`apps/mobile/src/app/(tabs)/index.tsx`: chart,
performance, movers, activity, gift button, challenges; no games),
`components/team-game.tsx`. Web: Kalshi and Polymarket sports UX (affiliate reviews,
Dune on World Cup volume), Sleeper's chat-led retention (Bloomberg, TechCrunch),
free pick'em and streak games (HotTakes, Neopoly, WeWard), social-casino bonus and
collection systems (Liquid and Grit reports).

**Learned.**

- The live game is where prediction markets hook people (score + moving probability +
  live activity). Our prices move on games, but Home never mentions a game, even
  though `docs/product-vision.md` lists a "Today's Games" widget. Added as #4.
- Sleeper's founder credits retention to league chat ("people don't really leave
  group chats"). Private friend leagues with a members' feed would get most of that
  without chat moderation; merged into the leagues item.
- Free pick'em streaks are the standard no-stake hook. Key policy line: picking is a
  contest; staking coins on a single game would be simulated gambling (Apple: frequent
  = 18+). Added as #11 with that guardrail.
- Social casinos treat daily bonuses and collection albums as cheap, high-reach
  systems; supports the collection item. Sources are 2016–17 and vendor-written.
- Source quality this round was weak (affiliate review sites, founder quotes). No
  independent cohort data for Sleeper or Kalshi.

**Backlog changes.** Added #4 "Your teams play today" and #11 "Call it"; merged
private friend leagues into #8; 13 items.

## 2026-10-27 — Round 4: App Store and Play signals

**Looked at.** Our App Store record (iTunes lookup and review RSS for id6818886002,
US/CA/GB), our Play listing (built-in browser), iTunes Search API rank for six
keywords, and the last 100 US reviews of PredictionStrike, Stock Market Simulator &
Game, Trading Game Stock Market Sim, Trading Game - Stock Simulator and Sports
Predictor. Then checked our team page and house-account setup against what the
reviews complain about.

**Learned.**

- **Zero ratings** on the App Store (v2.1.0) and none shown on Play (500+ downloads).
  The app has no review prompt.
- **Ratings disagree**: App Store 12+ "Infrequent/Mild Simulated Gambling", Play
  "Everyone".
- **Search**: #1 for "sporty stocks", outside the top ~90 for "sports stock market"
  and similar terms (Search API proxy, unverified against real App Store search).
  Kalshi, Polymarket and ProphetX own those results.
- **PredictionStrike**, the closest sports-stock rival, is failing: 87 of its last 100
  reviews are one-star (lockouts, no support, cash withdrawal issues).
- **Sim review themes**: confusion/no tutorial (10 in Trading Game Stock Market Sim),
  pay-to-win and energy gates (9), suspicion of rigged prices (5; 7 in Sports
  Predictor). Players who see a drop right after buying assume manipulation.
- **Our team page never mentions championship odds**, though price is odds × 100 and
  the history table stores the probability. That's the cheapest fix for both the
  confusion and the "rigged" suspicion.
- The Play "What's new" says the reel spans "every team you hold"; it actually spans
  every eligible team.
- House accounts don't move prices (prices come from odds) but sit on leaderboards by
  owner decision; noted as a guardrail for any reward-paying leagues.

**Backlog changes.** New #3 (odds and "why it moved" on team pages), #4 (rating
prompt), #7 (store keywords and release-note fix); age-rating item updated with the
current labels; two new guardrails (no pay-to-win, house accounts outside paid
placements). 16 items.

## 2026-10-27 — Round 5: our own data (read-only)

**Looked at.** SELECT-only queries via `supabase db query --linked` on `users`,
`auth.users`, `house_accounts`, `game_visits`, `game_states`, `game_rewards`,
`transactions`, `holdings`, `teams`/`team_prices`, `team_price_history`, `games`.
All aggregates in SQL, so no PostgREST row caps apply. House accounts excluded.
Also read `src/app/privacy/page.tsx` for email-use language.

**Learned.**

- **Scale:** 179 real players + 25 house accounts. (CLAUDE.md's "users 1100+" no
  longer matches `public.users`.) New signups: 17 in 30 days, 2 in 7.
- **Activity since the game layer launched (2026-10-02):** 11 players have any visit;
  WAU 4, MAU 11. Of those 11, 6 came one day only; next-day return 4 of 11;
  week-1 return 4 of 9; week-2 return 2 of 9. Tiny samples; directional only.
- **Dormant base:** all 168 Feb–Sep signups still hold portfolios, ~164 have confirmed
  emails, and almost none have signed in for 30 days. Reaching them by email is the
  cheapest growth available → new #1.
- **Gifts:** 45 ever granted. Live pool (84 teams): Legendary 3, Elite 3, Epic 22,
  Rare 25, Common 31, so Epic+ is 33%. 15 earned challenge/badge gifts are unseen,
  mostly with lapsed players. 15 of 42 gifted (player, team) pairs were later traded
  (buy or sell): gifts do prompt activity.
- **Trading:** 86 trades by 8 players in 30 days.
- **Streaks:** best ever 6 days; the 3 players who reached 3+ have lapsed. No one has
  hit the 7/30/100-day badges yet.
- **Price moves around games** (60 days): football win median +9.8%, loss −19.4%;
  baseball ±5% median (avg ±11%); basketball and hockey medians under 1%. Football is
  the event to build game-day features and score pushes around.

**Backlog changes.** New #1 win-back email. Data added to "Your teams play today",
bad-luck meter (13% five-miss rate), streak freeze (moved down to #12: no streaks to
protect yet), and leagues (public cohorts parked until ~60 WAU). 17 items.

## 2026-10-27 — Round 6: Duolingo benchmark (requested by the owner)

Inserted ahead of the simulator playtest at the owner's request ("duolingo is a good
example"). The playtest moves to round 7.

**Looked at.** Duolingo's own blog (improving the streak, Friend Streak launch and
product lessons, leagues), the KDD 2020 notification-bandit paper (round 2),
Deconstructor of Fun's 2025 teardown, Taplytics/Appcues on delayed sign-up,
commentary on Duo's notification tone (Medium, UniversityXP/El País), fan wiki and
guides for freeze/repair and league counts (low reliability). Mapped each mechanic to
our code: streak rules (`docs/game-layer.md`), weekly challenges
(`track_game_progress`), gifts, Ranks, invites, guest flow (`return-to.ts`, Home
starts guests on Market).

**Learned.**

- Duolingo's biggest measured streak gain came from making it _easier_ (one lesson,
  not the daily goal): +3.3% D14, +1% DAU, +19% new learners on a streak. Ours already
  needs only an open.
- Friend Streak: +22% daily completion for learners with one (correlational); capped at
  5 slots; the first invite was the main funnel hurdle.
- Chests unlock hours later to create a second visit; quests stretch sessions; timed
  windows break routine. We can key these to kickoffs, which Duolingo can't.
- Delayed sign-up is quoted at ~20% DAU. Our guests can preview a trade but can't see
  the gift reel, our strongest first-minute moment.
- Duo's guilt-heavy tone works but is criticized for upsetting kids; with a 12+
  rating we should take its channel-protection rule ("we'll stop these for now"),
  not its guilt.
- League promotion counts differ across low-quality sources; the shape (30-person
  rooms, promote/demote weekly) is reliable.

**Backlog changes.** New #7 (guest opens first gift), #10 (daily quests + kickoff
gift + double-gift windows), #15 (friend streaks). Push gets a tone guide and stop
rule; streak freeze becomes "freeze and repair"; leagues get Duolingo's structure.
Added a Duolingo mapping table. 20 items.

## 2026-10-27 — Round 7: playtest (blocked) → code walkthrough and website funnel

**Planned.** Hands-on playtest in the iOS simulator with the native test account.
**Blocked.** `npx expo run:ios` generated `apps/mobile/ios/` (gitignored) and bundled JS,
but this Mac has no CocoaPods or Homebrew, and the Expo CLI treated the simulator UDID
as a physical device (signing error). No simulator `.app` exists locally. The
`development-simulator` EAS profile would work but spends cloud build credits, so I
asked the starting session; until it answers, playtests stay code-level.

**Looked at instead.** First-run code path (`(tabs)/index.tsx`, `lib/game.tsx`,
`gift-button.tsx`, `account-form.tsx`, `return-to.ts`) and the live website
(sportystocks.com, built-in browser).

**Learned.**

- **Gifts are hidden behind a 36-pt header icon.** `openGifts` has one caller (that
  icon). Challenge and badge notices auto-present; share gifts never do. A brand-new
  player finishes onboarding, lands on "You don't own any teams yet", and must
  notice a badge to find their guaranteed Epic+ share. Matches round 5's 15 unseen
  gifts. → new #3, S effort, OTA.
- Guests start on Market (Home redirects); the guest "first trade" is a preview that
  resumes after sign-in, not a stored order. That shapes how a guest gift (#8) can work.
- **Website, found in passing:** "Moving today" (`src/app/page.tsx:88`) has no 0.50 SC
  floor and showed teams at 0.11–0.42 SC; the public weekly leaderboard shows legacy
  usernames built from the first 10 characters of players' email addresses
  (`20260403142943_create_user_profile_trigger.sql`). Logged under "Found in passing".
- The website's demo and FAQ ("Is Sporty Stocks gambling?", "safe for teenagers?")
  are clear about no cash value; consistent with the age-rating item.

**Backlog changes.** New #3 "Put the daily gift in front of the player"; renumbered
to 21 items; added a "Found in passing" section.

## 2026-10-27 — Round 8: case-opening and gacha, second pass

**Looked at.** Pokémon TCG Pocket's Wonder Pick (Serebii, Pokémon.com, fan guides),
gacha rate-up banners and the anti-FOMO counter-trend (HostedGG, Game Developer,
Nikke analyses), 2026 loot-box rules: PEGI's June 2026 criteria (VGC), Brazil's ECA
Digital (Intergame, Gazeta do Povo), Belgium/Netherlands and UK summaries (law-firm
blogs).

**Learned.**

- **PEGI from June 2026:** paid random items → PEGI 16; daily mechanics that reward
  returning → PEGI 7, but ones that _punish_ not returning → PEGI 12. Our streak
  reset may read as punishment, which is another reason for freezes/repair.
- **Brazil** has banned paid loot boxes for minors since March 2026, and enforcement
  started with app stores. Every 2026 rule I found targets _paid_ randomness, so free
  gifts are fine and selling openings is effectively closed. Guardrail strengthened.
- **Wonder Pick** turns other players' openings into your own chance (face-down pick of
  1 of 5, friends get reserved slots, add-friend afterwards). Mapped to a "friend pick"
  after a follow's Elite/Legendary pull; merged into the friend streaks item.
- **Rate-up banners** map neatly onto the sports calendar: a featured matchup whose two
  teams are 3× as likely in that day's gifts. The genre is moving toward visible
  ceilings over scarcity; copy that. Merged into the daily quests item.
- Sources: VGC and Intergame are solid news; the Belgium/NL/UK summaries are
  secondary blogs.

**Owner direction received.** Use the simulator. The starting session queued EAS
build `ae603907-593a-462a-be97-05c5796938e0` (development-simulator); the playtest
resumes when it lands.

**Backlog changes.** Age-rating item gets the 2026 rules; #11 adds the featured
matchup; #16 adds friend picks; the "never sell openings" guardrail is stronger.

## 2026-10-27 — Round 9: trading sims and broker apps, second pass

**Looked at.** eToro CopyTrader and its Popular Investor program, Robinhood onboarding
and watchlist docs (mostly dated or paywalled teardowns), Wealthsimple's redesign
notes. Checked our profiles, follows and the absence of a watchlist.

**Learned.**

- **Copying is the broker world's best social loop.** eToro makes following someone a
  one-tap mirror of their portfolio, rewards the people being copied, and backs it with
  public profiles showing returns and holdings. Our profiles already show holdings, so
  "Copy portfolio" is a short step. It also answers the "how do I play" problem by
  giving a new player a sensible starting mix. New #12. It must be one atomic server
  order, and house accounts must not be the suggested "#1".
- **Watchlists feed alerts.** Robinhood's movement alerts cover held _and_ watched
  stocks; we only have a favorite team. Added "star a team" to the push item so score
  pushes reach people before they own anything.
- Wealthsimple's CPO frames the design balance as too smart bores people, too simple
  breeds distrust; it fits item 5 (explain moves with real odds instead of hiding them).
- Little primary material on current Robinhood onboarding; marked as a gap.

**Playtest status.** The owner cancelled the EAS build on purpose and is installing
Homebrew and CocoaPods for a local `npx expo run:ios`; the playtest resumes when `pod`
is available. Next time, target the simulator by name (`-d "iPhone 18 Pro"`), since the
UDID was mistaken for a physical device.

**Backlog changes.** New #12 copy portfolio; push item gains a watchlist; 22 items.

## 2026-10-27 — Round 10: prediction markets, fantasy, social casinos, second pass

**Looked at.** Monopoly Go's sticker economy (Tech Insider analysis, Dexerto and AFK
guides), pick'em apps (PrizePicks, Underdog, Sleeper via Stokastic, RotoGrinders,
Sacra). Sleeper's "tailing" feed turned up no primary source.

**Learned.**

- **Duplicates become social currency.** Monopoly Go lets players send spare stickers
  or propose 24-hour trades; gold stickers move only during events; the album wipes at
  a deadline. Players built Facebook groups to trade. For us: send one gifted share a
  day to a follow or an invite link, with limits to stop alt-account farming. Merged
  into #17.
- **Seasons are natural albums.** Our collection item gets a "season album" frame that
  closes at the championship: a real deadline, no invented scarcity.
- **Pick'em wins on one-tap simplicity** ("more or less", entries in under a minute).
  Added to the "Call it" item.
- Source quality: the Monopoly Go revenue and "outsourced retention" lines come from one
  analysis piece; pick'em sources are affiliate reviews.

**Backlog changes.** #17 now covers sending a share; #18 gains the season album;
#19 gets the one-tap note. Still 22 items.

## 2026-10-27 — Round 11: store charts and new launches

**Looked at.** iTunes top-free charts (Sports apps 6004, Sports games 7016, Finance
6015), store lookups for the new entries, and the latest review feeds of 82-0 and
20-0.

**Learned.**

- **Pack-ripping went mainstream in 2026.** Packz (#3 Sports games, 22.7k ratings),
  Tilt Rips (#9; App Store advisory "Loot Boxes"), Stadium Vault (#26), and Underdog's
  "Rips" sell digital openings of physical cards for cash. All are 17+. Stadium Vault
  leads its description with transparent odds. It confirms the appetite for our reel,
  shows odds transparency as a selling point, and marks the line we must not cross
  (selling openings).
- **Spin-and-draft games are the free breakout.** 82-0 (#1 Sports games), All Dubs
  (#6), 20-0 (#27): spin a random team and era, draft, simulate, share. Free,
  rated 12+ or 4+. Then the backlash: 28 of 82-0's latest 50 reviews are one-star,
  20 mention ads, mostly about paid respins; 20-0's one-stars accuse the randomizer
  of bias. New #12 "Daily Draft": a guest- and web-playable spin-and-pick portfolio
  with a weekly share card, no paid respins.
- **Prediction markets keep climbing:** Kalshi #3 and Polymarket #10 in Finance;
  Novig #8 and DraftKings Predictions #23 in Sports. All cash, 17+. They own "sports
  trading" search intent (round 4).

**Backlog changes.** New #12 Daily Draft; tier-odds item gains the Stadium Vault
evidence; 23 items.

## 2026-10-27 — Round 12: our own data, second pass (read-only)

**Looked at.** SELECT-only queries on `users` (onboarding, favorite team, first trade,
`email_notifications`), `game_rewards` (seen times), `referrals`.

**Learned.**

- **Email preference already exists:** `users.email_notifications` defaults to true and
  is true for all 179 real players (168 of them dormant). The win-back email can respect
  it without a migration; default-on is still not express consent (legal check stands).
- **October funnel (11 signups):** 10 onboarded, 6 made a first trade, 7 got a gift,
  6 opened one, median 2.8 min from sign-up to first opening. New players mostly find
  the first gift, so item #3 is mainly about the daily and earned gifts later on; its
  impact is revised down to medium–high.
- **Only 3 of 11 set a favorite team.** Personalized game-day features need it; added
  a "Who do you root for?" step to #9.
- **Referrals:** 1 completed referral ever. The 25-share invite bonus isn't moving people
  yet, which supports shareable artifacts (Daily Draft share card, rank share) over
  bigger bonuses.

**Backlog changes.** #1 uses the existing email flag; #3 evidence and impact revised;
#9 gains the favorite-team step. Ranking otherwise unchanged.

## 2026-10-27 — Round 13: playtest slot (still blocked) → trade and invite copy walkthrough

**Status.** The owner is installing Homebrew and CocoaPods for a local build; `pod`
isn't on PATH yet. Did a copy pass on `app/trade.tsx`, `app/players/invite.tsx` and
`components/invite-card.tsx` instead.

**Learned.**

- The sale screen's win headline is "Cashed out on the {team}." That conflicts with the
  "never cash" brand rule; logged under "Found in passing".
- Two disclaimers say "No cash deposits or cash winnings"; the brand rule's suggested
  wording is "nothing to deposit or withdraw". Noted alongside.
- The invite bonus pays only after the friend's first trade, and the copy says so
  clearly ("arrives after your first trade"). With one completed referral ever, the gap
  is likely reach, not clarity; no new item.
- The first-trade success screen ("Your first team is in.") and the share buttons on
  sales ("Share the win") are good, on-brand moments; the rating prompt (#6) and the
  push permission ask (#2) could sit right after them.

**Backlog changes.** One "Found in passing" entry. No re-rank.

## 2026-10-27 — Round 14: case-opening, third pass (digital sports cards)

**Looked at.** Topps BUNT (App Store listing, Beckett, TouchArcade), NBA Top Shot drop
history and blog (The Block, Top Shot mailbag), CS2 trade-up contracts (SteamDB,
csdb.gg guides).

**Learned.**

- **Topps BUNT is our closest analogue:** free daily packs and coins, a prize wheel
  "front and center" on open, set completion with awards, cards that score in real
  fantasy contests, and combining cards into rarer ones. It backs #3 (gift up front),
  #20 (sets) and a new trade-up mechanic.
- **CS2 trade-ups** give low pulls a use and publish exact odds by formula. Ours:
  five same-tier gifted shares → one gift from the next tier, roughly value-neutral.
  New #17. Only gifted shares qualify, so coins never buy an opening.
- **NBA Top Shot** shows how fast trust goes when a "random" draw turns out not to be
  (winner order re-sorted by account ID, compensation paid). Added a monthly public
  "gifts by tier" line to #14.
- Sources: BUNT retention detail is from a ~2018 Beckett article; Top Shot material is
  mostly 2021, plus one December 2025 company post.

**Backlog changes.** New #17 trade-up; #3 and #14 gain evidence; 24 items.

## 2026-10-27 — Round 15: broker apps, third pass (social trading)

**Looked at.** Robinhood Social (newsroom 2026-03-18, CFOtech, Fortune headline),
Public.com's social feed (Contrary Research, 2023), our activity feed component.

**Learned.**

- Robinhood's social beta is a feed of verified trades on identity-checked profiles,
  with likes and comments and trading straight from the feed. Copying and tailing are
  now mainstream broker features, not fringe.
- Our feed rows only link out (player, team); no "buy too", no reactions, and gift
  pulls don't appear. Merged into #13, renamed "Social trading: copy, tail and react".
- Public.com's feed used threaded comments and reactions; no source on whether it
  pulled back. Free-text comments carry moderation cost (we have `players/report`),
  so reactions first.

**Backlog changes.** #13 broadened. No new items.

## 2026-10-27 — Round 16: prediction markets, third pass (Manifold, play money)

**Looked at.** Manifold Markets via a wiki entry, a pm.wiki guide and Manifold's own
user markets (secondary; no official docs surfaced). Then a backlog consistency pass:
every cited file path checked; bare `ranks.tsx`/`profile.tsx` made explicit. The only
missing paths are files the backlog proposes to create. Left a status note in the
shared notes folder.

**Learned.**

- Manifold's daily streak bonus escalates (about 5 → 25 mana a day). Ours is a flat 5 SC.
  Added "day-7 gift ×2" to the streak item (#18).
- Its users describe streak counters as polarizing: great for the engaged, accelerating
  churn for the lapsing. Consistent with Duolingo's freeze findings and PEGI's
  "punish non-return" criterion.
- Manifold auto-lends back part of the coins locked in long-dated positions so players
  can keep trading. We have the same season-long lock-up, but no evidence our players
  run short on coins; not added. Worth a data check later (balances under 50 SC
  among active players).
- Manifold tried sweepstakes cash in 2024–25 and halted it in 2025 (user-market
  comments, unverified). Reinforces staying coins-only.

**Backlog changes.** #18 gains escalating rewards. No re-rank.

## 2026-10-27 — Round 17: store signals, second pass (Topps BUNT reviews)

**Looked at.** The latest 100 US App Store reviews of Topps BUNT (id514398862,
2026-04-10 → 2026-10-21), our closest analogue (free daily packs, sets, real-game
contests).

**Learned.**

- 39 of 100 are one-star. Keyword counts: sets/collect 26, pay/money/coins 19,
  crashes/bugs 18, daily/free 17, trading 10, odds/pulls 5.
- **A store redesign backfired:** a run of one-stars about extra taps to open packs and
  set progress being hidden ("If it ain't broke, don't fix it"). Lesson for #3: add
  the new gift card without taking away the icon players already know.
- **Free players feel squeezed out** after monetization changes ("don't give out coins
  anymore like 2025", "drive away free to play users"). Our edge is the opposite;
  added a positioning note to #10 and an ad-audience idea.
- **Distrust of randomness runs deep**: players screen-record openings and accuse the
  pulls of favouring duplicates. Strengthens #14's public tier stats; duplicates
  complaints support #17 trade-up.
- **Crashes during pack opening** are a top complaint; worth keeping the reel's
  Crashlytics signal on the owner's dashboard.

**Backlog changes.** Evidence added to #3, #10, #14, #17. No re-rank.

## 2026-10-27 — Round 18: our own data, third pass (read-only)

**Looked at.** Balances and holdings of the 11 players active since 2026-10-02; what
happens to gifted shares (`transactions` BONUS rows vs. later BUY/SELL, current
`holdings`).

**Learned.**

- **Most active players haven't invested.** Median balance is still 1,000 SC (the full
  starting amount); median holdings value is 104 SC, mostly gifts. Two players are under
  10 SC. So a coin-loan mechanic (round 16) is irrelevant; the problem is getting the
  first real portfolio built. Promoted the copy item to **#6, "Starter portfolio and
  social trading"**, with a one-tap starter portfolio offered right after the first gift.
- **Gifted shares:** 45 gifts; 31 still held (69%), 15 sold at some point, 8 of those
  within a day; 4 times the player later bought more of the gifted team. A gift is
  slightly more likely to be flipped than to lead to a purchase, which supports
  showing the championship upside on the reveal (#4) as a reason to hold.

**Backlog changes.** #6 new position and framing; items 6–13 shift down one.

## 2026-10-27 — Round 19: case-opening, fourth pass (haptics and sound spec)

**Looked at.** Apple HIG "Playing haptics", WWDC19 Core Haptics material, Expo audio
docs for SDK 57, our reveal's current haptics (`daily-share-reveal.tsx`: selection tick
per slot, success on landing, extra heavy for Elite+).

**Learned.**

- `expo-audio` defaults to playing in silent mode; a casual game's UI sounds should not.
  Spec'd `playsInSilentMode: false` + `mixWithOthers`.
- Apple's guidance stresses consistent cause and effect and warns that overuse dulls
  haptics; our reel fires a selection haptic on every slot crossing, which is dense in
  the fast first second. Suggest throttling there.
- `expo-haptics` covers impact/notification/selection only; truly custom tier patterns
  would need another library. A five-step ladder is possible with what we have.

**Backlog changes.** #23 now carries an implementation-ready spec. No re-rank.

## 2026-10-27 — Round 20: synthesis

**Did.** Added a "Suggested order" section to the top of the backlog that groups the 24
items by how they ship: owner-only tasks (age rating, store listing, legal read for
email), one OTA batch of read-only UI changes (#3, #4, #5, #15, plus #14 with one small
migration), the win-back email, a single store build carrying all native changes (#2
push, #7 rating prompt, #23 sound), then the loops that need returning players, and
finally the features that need a larger weekly base.

**Why.** Twenty-plus ranked ideas are hard to act on; grouping by ship vehicle shows the
first two weeks can move the top five without waiting on a store review.

**Playtest.** Still waiting on CocoaPods.

## 2026-10-27 — Round 21: widgets and Live Activities

**Looked at.** Duolingo's widget post, secondary retention summaries, Expo's widgets
docs (SDK 55–58) and blog.

**Learned.**

- No published lift figure for Duolingo's widget; it's described as a reminder channel
  (secondary). Treat the impact as unproven.
- `expo-widgets` in SDK 57 builds home-screen widgets _and_ Live Activities from Expo
  UI components with a config plugin; status labels conflict between pages (stable vs.
  alpha). Frequent Live Activity updates need an Info.plist flag and can still be
  throttled.
- Fit for us: a streak/gift/portfolio widget, and a game-day Live Activity for held
  teams. Both native, so they belong in the same store build as push.

**Backlog changes.** New #13 "Home-screen widget and game-day Live Activity"; items
13–24 shift down one (25 items); suggested order updated.

## 2026-10-27 — Round 22: referrals

**Looked at.** Our referral code (`complete_referral`: both halves of the 25-share bonus
pay on the friend's first trade), Robinhood's referral terms (Doctor of Credit,
MyMoneyBlog), referral best-practice posts (vendor opinion), a 2026 field experiment
abstract on referral incentive conditions in a mobile game.

**Learned.**

- Our invite bonus pays nobody until the friend trades, and only 6 of 11 recent signups
  traded; one referral has ever completed.
- Robinhood's gift didn't require funding; reviewers call that its edge. Practitioners
  argue for immediate rewards (opinion, no data).
- The one rigorous source (66k inviters) shows stricter conditions cut invites by 77% but
  raised acceptance per invite 11×, so gating trades volume for quality. Worth an A/B,
  not a blanket rule.

**Backlog changes.** New #12 "Pay the invited friend on sign-up" (inviter still paid on
first trade, with anti-farming guardrails). 26 items; suggested order updated.

**Playtest.** Local build in progress (CocoaPods installed). Neither test-account
credentials file exists on this machine; asked how the owner wants to sign in, and
will start with guest flows.

## 2026-10-27 — Round 23: simulator playtest (guest flows)

**Setup.** CocoaPods installed by the owner. `npx expo run:ios --device "iPhone 18 Pro"`
again mistook the simulator for a physical device (code-signing error), so I built the
generated workspace with the simulator build tool (Debug, 118 s), launched the dev
client and pointed it at Metro. Created the gitignored `apps/mobile/.env.local` with
the public Supabase URL and anon key copied from the root `.env.local`, which the
bundle needs. Neither test-account credentials file exists on this machine, so the
signed-in loops (onboarding, gift reveal, trading, challenges, badges, invites,
leaderboards) were **not** playtested. Screenshots: `docs/research/playtest-2026-10-27/`.

**Learned.**

- **Baseball prices have been frozen since Oct 19 (urgent).** The Dodgers page showed
  "No price history yet."; read-only queries show no baseball price rows since
  2026-10-19 while the other sports updated today. The Brewers lead the World Series
  3–0 but still trade at 55.74 SC; eliminated teams stay tradable and Epic-giftable.
  Logged at the top of "Found in passing"; proposed a fix session.
- **"Choose my first team" leads to a bare search box.** The keyboard covers the
  results and the welcome card never collapses. New #4: a real picker.
- **Empty charts:** any team without a recorded price in the last week shows an empty
  state on the default 1W range. Added to #6.
- **Trending shows teams whose season is over** (Braves +47.91% beside a 20-day-old
  loss); the sign-up wall's marquee leads with eliminated teams.
- **Guest trade preview works** ("Preview Dodgers", cost and coins left), but says
  nothing about upside or odds and happily previews an eliminated team. Supports #5/#6.
  (An earlier note that Buy skipped the preview was my tap landing on the sheet's
  button as it opened; corrected.)
- "No cash deposits or cash winnings" appears twice in a guest's first minute.
- Tooling notes for next time: typed text sometimes lands twice; deep links only
  resolve after a JS reload (`curl -X POST localhost:8081/reload`).

**Backlog changes.** New #4; #6 gains the empty-chart fallback; "Found in passing"
gains the baseball freeze and stale Trending. 27 items; suggested order updated.

## 2026-10-27 — Build-out: "fix everything"

The owner asked to fix everything listed, audit every screen for simplicity, and restyle
the App Store screenshots like HockeySync. Plan approved; parked items (leagues, Daily
Draft, collection, "Call it") stayed parked. Work ran here plus six background agents in
the same checkout; every batch was type-checked, linted and unit-tested (162 tests) and
pushed to master, which ships app changes over the air. See the Status block at the top of
`backlog.md` for what shipped where.

Lessons: parallel `supabase db push` runs applied other agents' half-written migrations
(now in `tasks/lessons.md`); native dependencies change the runtime fingerprint, so the
native batch went last so earlier over-the-air fixes reached 2.1.0 players first.
