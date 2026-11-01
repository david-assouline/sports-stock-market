# Lessons

## 2026-10-01 — Ledger signs and recoverable P&L

- Detection: BUY transaction amounts are negative cash outflows; a replay must normalize them to positive cost basis.
- Prevention: use absolute purchase debits and reconcile reconstructed remaining quantity and cost against holdings before marking historical P&L known.

## 2026-10-01 — Keep holdings rows compact

- Correction: the owner wants only the signed SC and percentage change in “Your teams,” without a repeated unrealized P&L label.
- Prevention: explain P&L in the summary and detail views; keep the owned-team list focused on values and changes.

## 2026-10-01 — Public gameplay details

- Failure: treated virtual portfolio quantities and trade amounts as private during the social audit.
- Detection: the owner clarified that Sporty Stocks is a public game and all gameplay figures should be visible.
- Prevention: public player profiles include SC balance, share quantities, position values, cost basis, trade prices and trade amounts. Do not introduce visibility restrictions for game data without a product requirement.

## 2026-10-01 — Auth callback SDK identifiers

- Detection: the installed auth SDK uses `sb_flow_id`, not `flow_id`, and its public result type omits the runtime redirect type.
- Prevention: check installed source for PKCE identifiers and type narrow optional runtime fields; regression-test native and Expo callback URLs.

## 2026-10-01 — Build success does not verify native startup

- Detection: the first development binary compiled but UIKit trapped before JavaScript because iOS 27 requires scene lifecycle adoption.
- Prevention: on Expo SDK 57 with Xcode 27, enable scene support through the supported build-properties plugin, regenerate native files and verify an actual cold launch before requesting sign-in tests. Never hand-edit generated iOS files to patch this.

## 2026-10-01 — Error exits need an accessible route

- Detection: callback error button replaced `/` while signed out, but Home is protected and the player remained trapped on the callback route.
- Prevention: choose explicit destinations using auth/recovery/onboarding state; regression-test signed-out exits. A consumed email link may still have confirmed the account, so offer normal sign-in instead of implying confirmation necessarily failed.

## 2026-10-01 — Successful callbacks must respect onboarding

- Detection: callback success targeted protected Home even when the freshly confirmed account had not selected a username.
- Prevention: wait for the matching provider session, choose the destination from account/recovery state, and key callback results to the incoming link. Regression-test new-account onboarding and recovery guard readiness.

## 2026-10-01 — Explain disabled account creation

- Correction: the create-account button was disabled for short passwords without explaining the minimum length.
- Prevention: show the requirement beside the password field before typing, remaining characters while short, and a clear met state; do not rely on button opacity or a submit-time error.

## 2026-10-02 — Website numbers and marketing copy

- Correction: the owner wants all website numbers in Onest, matching the demo value, and Los Angeles Dodgers as the demo default.
- Prevention: unify the website numeric font token, keep sport labels neutral, and confirm current default-team requirements before reusing earlier examples.
- Correction: remove the redundant hypothetical-change/no-cash-value footer in the demo; keep clear hypothetical wording in the interaction itself and the shared site explanation.

## 2026-10-02 — Preserve verified screenshot captures

- Failure: overwrote a verified Market capture while cleaning development overlays; relaunch reintroduced a native deep-link prompt.
- Prevention: save the verified capture before changing simulator state. Do not overwrite a marketing asset until its replacement has been inspected.

## 2026-10-02 — Test anonymous database access through RLS

- Detection: checking table SELECT grants alone falsely flagged account access despite row-level security.
- Prevention: verify actual anonymous row visibility as well as function grants and output fields.

## 2026-10-02 — Validate complete invite destinations

- Detection: invite extraction accepted a valid six-character prefix followed by an extra route, and route normalization could strip punctuation into a different valid code.
- Prevention: parse exact supported invite URLs and code alphabet before storing pending referrals; use the same validation in the invite route. Keep typing normalization separate from link validation.

## 2026-10-02 — Reward triggers must not overwrite trading balances

- Detection: buy/sell and season settlement functions hold local balance values, so a money-crediting transaction trigger could be overwritten by subsequent writes or return a stale balance.
- Prevention: triggers persist eligibility/progress only; the separately locked, idempotent game sync credits rewards after financial operations complete. Use a server reset duration instead of the device clock to schedule midnight refresh.

## 2026-10-02 — Deferred features retain their designs

- Correction: marking the Shop coming soon should preserve its designed catalogue for later work.
- Prevention: keep the dormant component in source as well as Git history; remove its live entry point, not the reusable design.

## 2026-10-02 — Native Analytics needs regenerated build configuration

- Detection: installing RNFirebase before regenerating the native app left the old Podfile incompatible with the new SDK’s default SPM linkage.
- Prevention: configure Expo plugins first, regenerate the iOS project, then build. For the supported CocoaPods route explicitly disable SPM and force static linkage for both RNFB modules. Verify SDK startup and delivery separately from compilation.

## 2026-10-02 — Preserve read data and isolate confirmed mutations

- Detection: failed refresh erased useful data; a post-trade reward refresh could enter the same error handler as an order failure.
- Prevention: retain data only for the exact account/query, reject late requests, and treat server-confirmed trades separately from follow-up refreshes. Lock submissions synchronously and never retry an unknown trade outcome automatically.

## 2026-10-02 — Dark mode includes inverted and native surfaces

- Detection: inverted invite card copy and sell loading indicator used fixed pale/white colors on the dark theme's light ink surface. Team tints optimized for white text were reused as chart strokes on a dark canvas.
- Prevention: use onInk for inverted controls, restore the explicit theme before mounting screens, synchronize native appearance/keyboards, and evaluate chart contrast against its actual canvas separately from team-card contrast.

## 2026-10-02 — Prove crash delivery and symbolication separately

- Detection: Crashlytics detected the SDK but the debug crash trigger was disabled; after enabling test collection, the received crash needed a debug-dylib dSYM before Firebase could process it.
- Prevention: rebuild after native config changes, detach the debugger, force a crash and relaunch, then verify both ingestion and readable frames. Remove test triggers and restore development collection defaults before release export.

## 2026-10-02 — Discover the current simulator app name

- Detection: `com.apple.iphonesimulator` was invalid, but the app inventory listed Device Hub (`com.apple.dt.Devices`) with the iPhone window and fully usable controls.
- Prevention: inspect the native app inventory before declaring simulator control unavailable; use the current app identifier, then verify the visible device window.

## 2026-10-02 — Validate EAS archives and signing setup

- Detection: leaf-path ignore checks passed but EAS archived zero files because parent directory exceptions did not match traversal; non-interactive build generated an Android key despite freeze-credentials.
- Prevention: inspect the actual archive and assert required files before starting cloud builds. Check existing credentials explicitly; freeze-credentials does not prevent initial key generation. Never use a new key for an existing Play app.

## 2026-10-03 — Keep the stock market proposition explicit

- Correction: the owner wants more mention of stock market in the store listing.
- Prevention: name the sports stock market game early, use shares/stock prices/portfolio language naturally, and keep the real-money distinction clear without keyword repetition.

## 2026-10-03 — White app-icon background

- Correction: owner wants the app logo/icon on white.
- Prevention: keep the original green vector mark, export native and store icons consistently, and rebuild binaries when their packaged icon changes.

## 2026-10-05 — Built nine visual treatments before showing one

- **Failure mode:** asked for "suggested places" for team colors, then told "do 1-9", I
  built all nine (bands, rings, tints, dots) in one pass. The owner rejected eight of
  them on sight; most of the work was reverted.
- **Detection signal:** a request about look and feel with several new visual surfaces
  and no existing design to match.
- **Prevention rule:** for subjective visual work, build the one or two strongest options
  first, screenshot, and get a reaction before building the rest. Keep color additions
  restrained; the brand is minimal.

## 2026-10-06 — Google Ads form inputs need native key events

- Detection: filling the campaign end-date field changed visible text but did not commit the date; an offscreen virtual calendar cell click also failed to change the saved value.
- Prevention: type with native sequential key events and commit, then verify the collapsed date control and final campaign review. Never publish from input text alone; verify actual persisted schedule and spending limits.

## 2026-10-06 — Activation survives activity cleanup

- Failure: inferred lifetime-first trading from the retained transaction ledger after a prelaunch cleanup had deleted historical trades.
- Detection: the cleanup backup held 473 deleted completed trades; users retained their server-owned last_trade_at, and an existing durable activation flag was available.
- Prevention: inspect cleanup/checkpoint history before deriving lifetime eligibility. Use a durable server-owned marker under the account lock, backfill from retained evidence, and verify every backed-up historical account remains excluded after ledger deletion.

## 2026-10-06 — Event configuration versus event delivery

- Failure mode: claimed first_trade had to arrive before it could be imported to Ads.
- Detection: pre-registering the code event as a GA4 key event made it selectable for the Android stream while inactive.
- Prevention: distinguish configured/imported conversion from observed live delivery; inspect the import list before asserting an ingestion prerequisite.

## 2026-10-06 — Preserve native flow state ordering

- Detection: a logout step inserted at the first repeated profile assertion invalidated the later session-restore checks; sign-out also leaves the guest profile visible rather than automatically showing Market.
- Prevention: inspect the entire resulting flow after inserting into repeated sequences, and derive post-action destinations from route guards before asserting a screen.

## 2026-10-06 — Test artifacts and precise browser assertions

- Detection: Playwright HTML reports contain bundled JavaScript that ESLint treated as application code; duplicate store CTAs and Next route announcements made global selectors ambiguous.
- Prevention: ignore generated test reports in Git and ESLint; scope browser assertions to their main, form, or navigation landmark.

## 2026-10-06 — Pricing updates must acknowledge persistence failures

- Detection: mocked Supabase write failures were ignored and pricing increments still counted success.
- Prevention: inspect every read/write result, count only completed persistence, preserve per-team failures in batch status, and regression-test history/update/insert failures.

## 2026-10-06 — Local release-build JVM memory

- Detection: EAS local release compilation failed in Expo Updates KSP and Android lint with `OutOfMemoryError: Metaspace`; the daemon had a 512 MB cap.
- Prevention: inspect the daemon's actual JVM options, set adequate local-only `org.gradle.jvmargs` through `GRADLE_OPTS`, bound workers, and preserve the temporary EAS workspace for diagnosis. Do not patch generated Android files or disable lint to hide allocation failures.

## 2026-10-06 — Native rewards precede navigation assertions

- Detection: successful first login opened the daily reward modal; native accessibility exposed Continue while hiding the Home tab. Waiting for Home before dismissing rewards deadlocked the flow.
- Prevention: wait for either the navigation destination or reward action, dismiss the modal, then assert navigation and player identity. Label credential entry and redact retained runner artifacts.

## 2026-10-06 — Maestro expressions cannot contain regex quantifier braces

- Detection: the team UUID guard passed YAML syntax checks but Maestro truncated the inline expression at the closing brace in a regex quantifier and failed before login.
- Prevention: avoid nested brace syntax inside Maestro interpolation; check length separately and use a brace-free character regex. Device execution is required beyond YAML/parser checks. No trade had been submitted at failure.

## 2026-10-06 — Native social sections need fully visible controls

- Detection: Maestro found the feed heading at the bottom of Home but the filter below it remained offscreen, so a direct tap failed.
- Prevention: scroll to the actual interactive control before tapping, rather than treating a nearby heading as proof that the section is fully visible. Keep movers directly below the chart so the social content appears earlier on Home.

## 2026-10-06 — Brand tokens do not establish layout fidelity

- Correction: owner rejected the top-five holders design and asked whether it followed the brand book.
- Failure: used brand typography, colors and radii but rendered repeated four-stat grids, without comparing the composition to the Team, Components and Leaderboard boards.
- Prevention: inspect the relevant rendered boards before designing a new section; use compact player/value rows for rankings, establish one dominant metric, and show one native preview before extending the design.

## 2026-10-06 — Reuse the Market trending card

- Correction: owner wants Home movers to use the same component as Market trending teams.
- Prevention: extract the existing inline card into a shared component before adding another team summary surface; preserve its visual structure and use layout props only for container sizing.

## 2026-10-06 — Flatten styles on Expo Link children

- Detection: native flow passed navigation, but screenshots showed missing team-card backgrounds and invisible white prices/names.
- Failure: passed a React Native style array to the Pressable under Link asChild; Expo Router's Slot explicitly rejects child style arrays in development and does not merge them correctly in production.
- Prevention: pass a single flattened style object to Link children and inspect native captures even when interaction tests pass.

## 2026-10-06 — Preserve an accepted layout when expanding discovery

- Correction: owner clarified that compact holder rankings should stay; the next change concerns trending teams, latest scores and declines.
- Prevention: preserve accepted layouts and apply new requirements to the named surface. Rank increases/decreases separately so a quiet side never fills with teams moving the opposite way.

## 2026-10-06 — Trending price floor

- Correction: owner requires trending teams to cost at least 0.50 Sporty Coins, including the biggest decreases.
- Prevention: enforce the threshold in the shared mover selector before sorting/limiting; test 0.49 exclusion and exact 0.50 inclusion in both directions. Keep this rule in AGENTS.md.

## 2026-10-07 — Ring center text must fit its inner diameter

- Detection: owner screenshot showed the percent sign wrapping and the Unrealized label crowding the ring.
- Failure: a padded chip and unconstrained text competed for the small circular opening.
- Prevention: reserve an inset text width from the inner diameter, center each line explicitly, and fit percentage/label to a single line instead of placing a padded badge inside a narrow chart.

## 2026-10-07 — Maestro capture paths

- Detection: native navigation passed but takeScreenshot rejected an absolute /tmp path outside its run output directory.
- Prevention: use a relative screenshot name and set the test-output-dir explicitly; use adb screencap for a standalone absolute-path native capture.

## 2026-10-07 — Keep the holdings ring center empty

- Correction: after reviewing the centered-text preview, owner requested no content inside the ring.
- Prevention: preserve the empty center in both own/public profile charts; keep return figures in the existing performance section.

## 2026-10-07 — React Compiler and Animated values

- Detection: react-hooks/refs lint rejects reading an Animated.Value ref during render and passing it into styles/interpolate.
- Prevention: store the stable Animated.Value through a lazy useState initializer; reserve ref reads for effects/handlers. Do not suppress the compiler rule.

## 2026-10-07 — Digest runtime and delivery retries

- Detection: tsx preview rejected top-level await because the root project emits CommonJS.
- Prevention: wrap standalone TypeScript entrypoints in an async main and handle failure explicitly.
- Review: Resend idempotency compares payloads; recomputing a report after delayed GA ingestion can change its body. Persist the rendered payload before sending and reuse it for retries.

## 2026-10-07 — Website deployment upload boundaries

- Detection: direct CLI deployment included generated mobile Pods and failed on an SDK framework symlink; the first upload also exceeded Vercel's file-count limit.
- Prevention: keep a root .vercelignore that excludes the EAS mobile workspace, credentials and local artifacts from website deployments. Use the CLI archive option when the source tree exceeds the file-count limit.

## 2026-10-07 — Daily summary email density

- Correction: owner requested removal of lifetime counts, analytics link and explanatory footer.
- Prevention: keep daily email focused on daily metrics; retain metric semantics in the operational documentation. Include referral sharing activity alongside redemptions and activations.

## 2026-10-07 — Use the default development branch

- Correction: owner wants all work on the main development branch, with no feature branches.
- Prevention: work directly on the repository's default branch (currently master); create another branch only when explicitly requested. Continue requiring a current-turn request before committing or pushing.

## 2026-10-07 — Optional email clients must not break builds

- Detection: GitHub browser CI failed during Next.js route collection because importing the email module constructed Resend without a server-only API key.
- Prevention: construct optional provider clients inside guarded runtime send paths. Test module import and explicit missing-configuration returns with the secret unset; verify the production build under the same missing-secret condition.

## 2026-10-07 — Paginate using each table's actual key

- Detection: allocation audit dry run failed with `42703: column referrals.id does not exist` before any account writes; referrals uses referred_id as its primary key.
- Prevention: inspect schema keys before using a shared pagination helper, and parameterize its deterministic ordering column.

## 2026-10-13 — Random allocations must stay random to the last cent

- Correction: owner saw every seeded portfolio holding the same team; the October 7 exact-change tail used "fewest shares", which always picked the priciest team (in all 168 accounts, largest holding for 125).
- Prevention: never finish a random allocation with a deterministic optimizer. Fill exact change from random valid choices, and test the distribution across many runs (team frequency, largest-holding concentration), not just one plan.

## 2026-10-13 — Shared checkout with other threads

- Detection: ran `git checkout <file>` to drop my own edit while another thread had uncommitted work in the same checkout.
- Prevention: undo my own edits by editing them back, never by checkout/restore of a shared file; stage only my own files by path.

## 2026-10-27 — Single-bookmaker pricing froze a sport for a week

- Detection: baseball prices stopped on 2026-10-20 while the World Series was live; FanDuel had pulled the futures market and every run logged "No bookmaker data available", which nobody saw. Eliminated teams had also kept their last price since they dropped off the list.
- Prevention: never depend on one external source for a live price; fall back across books. A team absent from every book is out (0 and locked); absence from one book is just a flicker. Pricing errors that repeat need an alert, not only a log line.

## 2026-10-27 — Parallel agents and `supabase db push`

- Failure: several agents shared one checkout. One agent's `db push` applied another's migration files while they were still empty (created by `supabase migration new`, not yet written), recording those versions as applied with zero statements.
- Detection: read-only checks showed the versions applied but the table missing.
- Prevention: write a migration file's SQL in one step before any push can see it; when others share the checkout, apply only your own file (`supabase db query --linked -f <file>` then `supabase migration repair --status applied <version>`) or coordinate pushes. Never edit an applied migration; add a new one.

## 2026-10-27 — `supabase migration new` waits on stdin

- Failure: ran `supabase migration new <name>; cp <sql> <file>` from a non-interactive shell. The CLI read stdin (it accepts the SQL piped in), never exited, and left an empty migration file in the shared checkout for four minutes, the exact state the lesson above warns about.
- Detection: the command timed out; `ps` showed `supabase migration new` still running and the file was 0 bytes.
- Prevention: pipe the SQL in (`supabase migration new <name> < file.sql`) or pass `</dev/null`, then check the file size before pushing. Dry-run `supabase db push --dry-run` first and confirm the list holds only your own versions.

## 2026-10-27 — Store captures from a stale Metro and an unchecked frame

- Failure: two app edits never reached the simulator because Metro (no watchman on this machine) stopped seeing file changes, and a Ranks store capture went out with the daily-share sheet covering it because the reload popped the sheet after the screen was checked.
- Detection: the app still showed removed copy after a reload; the uploaded Ranks board showed the sheet in the store console preview.
- Prevention: after edits, restart Metro with `--clear` and confirm the change is in the bundle (`curl` the entry bundle and `grep`) before judging the screen. Open every capture file and look at it before building boards, and again before uploading.

## 2026-11-01 — Stopped a 24-hour run after one round

- Failure: the owner asked for 24 hours of non-stop audits and fixes with one report at the end. I wrote the report after the first pass and waited for a commit decision, then did a short second round and stopped again.
- Detection: the owner came back after 24 hours and asked whether there was more to do; the report's own leftover lists still held work that needed no decision.
- Prevention: for an open-ended "keep going" run, keep a queue of items that need no decision and work through it before reporting. A pending commit or push question isn't a reason to stop; leave it in the report. Stop only when the only items left need the owner.

## 2026-11-01 — Promised "no visible change" before reading the readers

- Failure: offered the owner "record cost basis on gift EXPIRY rows; nothing players see changes" as the recommended option. The app's Activity detail and `get_investing_summary` both read `transactions.cost_basis`, so the change would have shown a 0% return on every gift send and diluted the investing return.
- Detection: grepped `cost_basis` across the app before writing the migration.
- Prevention: before telling the owner a data change is invisible, grep every reader of the column (app, website, SQL functions) and say which ones were checked. When it isn't invisible, use a new column or say what changes.
