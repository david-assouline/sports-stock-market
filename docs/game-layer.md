# Game layer

Implemented October 2, 2026. Rewards and progress use hosted PostgreSQL; the app does not submit visit dates, reward amounts or badge eligibility.

## Rules

- The first successful sync sets the account’s calendar from its device IANA timezone. It stays anchored while traveling, avoiding repeated days or duplicate payouts from timezone changes. Server time determines dates; the device clock cannot mint rewards. Weekly resets are Monday midnight in that calendar, with DST handled by PostgreSQL. The foreground reset timer uses a server-provided duration.
- Opening an onboarded account earns 5 SC once per calendar day. Consecutive days grow the streak; missing a day resets it to one on the next visit. Best streak persists.
- Streak freezes (2026-10-27): every 7th day of a streak earns a freeze (hold at most 2) and doubles that day's gift (2 shares). A missed day spends a freeze automatically and the streak carries on. If a 7+ streak breaks (more missed days than freezes), opening on the comeback day and the day after restores it (old streak + 2). Rules live in the pure `game_streak_step`; `scripts/verify-game-streak.sql` checks them read-only.
- Gifts (2026-10-27): the share snapshot carries `tiers` (teams per rarity in the exact draw) and the reveal shows the odds before opening. After the three Epic-first gifts, the 5th gift in a row without Epic+ is drawn from Epic+ only (`gift_luck`; trade-up gifts don't count). Five gifted shares of one tier (opened gifts, still held, tier at current price) trade for one gift from the next tier (`trade_up_gifts`; removed shares are a zero-coin EXPIRY outside investing P&L). The invited friend's 25-share gift is granted when the code is applied; the inviter's still waits for the friend's first trade. Cold launch, foreground return and a foreground session crossing midnight record visits. Offline opens are not retroactively submitted: retry online to record the current day.
- Three weekly challenges pay 25 SC each: open on three distinct days, execute a buy/sell, hold teams across two sports. Highest progress persists even after selling. Trade triggers capture progress before positions change again. Current holdings and current-week trades are reconciled at sync, so activity before calendar initialization is recognized.
- Six badges each pay 50 SC once: first trade, seven-day streak, thirty-day streak, a position held for seven days, holdings across four sports, and a paid championship result. Historical qualifying trade/holding/settlement activity can unlock a badge at first sync. No rank-based badge is included in this participation-focused release.
- Completed prior-week challenges remain payable on next sync. The calendar rolls over lazily; there is no cron dependency, expiring claim or mandatory Sunday login.
- Rewards credit the spendable balance and appear as BONUS transactions, one per unique reward key. They count toward game portfolio/leaderboard value under the existing rules, and remain excluded from investing realized/unrealized P&L.
- Earnings are reconciled after trades rather than credited inside their triggers, preventing a trade or season-settlement function from overwriting a bonus. Completed challenge/badge progress is durable until the next successful sync.

- Daily quests (2026-10-27): three a day from a fixed list of five (open today's gift, open a team that plays today, make a trade, check Market movers, visit someone you follow), picked by a hash of player and day; quests that can't be done that day are left out. Trades and the opened gift are read from the ledger; screen quests go through `record_quest`, which checks the team has a game today or that you follow the player. Finishing all three sets the bonus gift to arrive at kickoff of today's featured game (now if there's none or it started); the first sync after that grants it. 20 finished sets in a month earn that month's collectible quest badge and a 2-share gift (`game_quest_badges`).
- Featured matchup (2026-10-27): per New York slate day the server stores one game, the highest combined price among football games, else any sport (`game_featured`). In that day's daily and quest draws both teams have weight 3. The snapshot carries `featured`, `tierWeights` and `poolWeight`; the odds row and the reel use them, and the reveal shows "Featured: A vs B · 3× in today's draw".
- Guest gift (2026-10-27): a guest on Market opens a gift drawn for an install token (`draw_guest_gift`, anon, Epic+, held 7 days, 5 draws per network a day, 300 an hour overall, no holdings written). After sign-up the app calls `claim_guest_gift` before the first sync: once per account and token, only for accounts created after the draw.
- Friends (2026-10-27): friend streaks between mutual follows (5 each) count days both opened the app, computed from `game_visits`; unfollowing ends one. When someone you follow pulls Elite+, your next sync within 24h offers one face-down pick of five (their team plus four from the pool, shuffled server-side, slots not readable by clients), one a day. Once a day you can send one gifted share to a mutual follow of 3+ days (received shares and sold-then-rebought shares don't count; at most 3 received a day); it leaves as a zero-coin EXPIRY and arrives as a gift. `scripts/verify-game-social.sql` checks all of this with rolled-back fixtures.
- Invite share (2026-10-27): from the Invite screen a player can add one sendable gifted share to their invite code (`hold_invite_share`; same rules as sending, one pending at a time). It leaves holdings as a zero-coin EXPIRY and is held in `invite_gift_shares`. The first account created after the hold that redeems the code gets it as a `sent` gift alongside the invite gift, once. Older accounts leave it pending. After 14 days, or when taken back, it returns at its old cost; a team under 0.50 at claim time also returns it. A season payout during the hold settles it like a holding (champion pays the sender, others retire). Expiry is lazy: the Invite screen read, add/take back, a redeem and every game sync. The share message says "Your invite includes 1 Dodgers share". `scripts/verify-invite-share.sql` checks this with rolled-back fixtures.

## App

Home has a trophy-yellow streak chip and three challenge progress rows. The chip and Profile link open Your game: streak, personal best, calendar/reset details, badge catalogue and total game rewards. Earned badges are visible on public player profiles.

New reward events display a dismissible celebration with success haptics. Server acknowledgment prevents the same event returning after restart; closing does not affect credited money. New portfolio highs and paid season results have zero-coin celebration events. Season copy includes owned shares and returned SC. A failed acknowledgment can be retried. Large batches and large text can scroll.

## Security and verification

New tables have RLS. Client writes are denied; game rewards/calendar are owner-readable, while earned badges/participation progress are public gameplay. Internal award/progress helpers are not executable by anonymous/authenticated clients. Financial functions lock the user before calendar/progress/reward writes; unique reward keys prevent replay payments. No client-supplied dates, monetary amounts or player IDs are accepted by the sync RPC.

Hosted migrations are applied. `scripts/verify-game-layer.sql` uses rolled-back fixtures for local dates/timezone switching, streak continuation/reset, first/repeat trade, old-week claim, four-sport/holding/season badges, exact BONUS accounting, server countdown, progress permissions and own-event acknowledgment. Social/investing rollback suites still pass. Mobile/web typechecks and lint pass; 19 auth/invite/P&L/settlement tests pass; iOS production JavaScript/Hermes export succeeds.

Simulator visual verification: real 5 SC daily reward, 1,005 SC balance, one-day streak, local Toronto reset, three challenge rows and badge catalogue. Owner confirmed the screen. Acknowledged reward disappeared. Full dark-mode/large-text/offline UI checks and physical haptic feedback remain release QA; no native binary rebuild was needed because no native dependency changed.

The live signed-in simulator account legitimately received its 5 SC open reward. SQL fixtures and their rewards were rolled back. No real trade or season payout was performed for this verification. No commit/push or store submission.

## Call it and the season album (2026-10-27)

- **Call it:** one free pick a day on the featured game (New York date), changeable until
  kickoff, no coins staked. Calls settle on read once the game has a final score; ties and
  games with no result 3 days after kickoff are void. Only a loss breaks the streak. Streaks
  of 3, 7 and 15 pay 1, 2 and 5 shares (kind `call`), again on each new run. Table `calls`,
  RPCs `make_call`, `get_call`.
- **Season album:** `team_divisions` maps all 124 teams. A set (a division, or a whole sport)
  completes when the player holds every buyable team in it at once; teams below 0.50 SC don't
  count, and a set closes once any of its teams is eliminated. Division = 3 shares, whole
  sport = 25 shares plus a season badge, once per season (`album_season(sport)` = last
  completed payout year + 1). Rewards are granted when the album screen loads
  (`get_album` → `claim_album`, kind `album`).
