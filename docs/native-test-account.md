# Dedicated native test account

Created on 2026-10-06 for the Android Maestro suite, separate from customers and
the shared store reviewer account.

| Field                 | Value                                                                     |
| --------------------- | ------------------------------------------------------------------------- |
| Email                 | sporty-e2e+android@sportystocks.com                                       |
| Public username       | sporty_e2e_android                                                        |
| User ID               | 41701e2a-f3de-4469-bc4d-f74ee58a2a03                                      |
| Auth marker           | app_metadata.test_account = native_e2e                                    |
| Backend               | Existing hosted Sporty Stocks Supabase project                            |
| Credentials           | .env.maestro.local at the repository root; ignored, owner read/write only |
| Initial fixture       | Standard 1,000 Sporty Coins, no holdings or seeded trades                 |
| Current trade fixture | Los Angeles Dodgers, 969ec090-7b6f-4d58-938f-ebd684e75c56                 |

The password is generated and never included in tracked documentation or command
arguments. Open the local credentials file to retrieve it. The account was
pre-confirmed with Supabase Admin and onboarded through the authenticated
`update_player_account` RPC, using the star avatar. This fixture does not test
email delivery, confirmation links, or the onboarding UI. Ordinary login/game
rewards can change its balance; there are no artificial top-ups or resets.

## Provisioning and reuse

```sh
node scripts/setup-native-test-account.mjs           # read-only dry run
node scripts/setup-native-test-account.mjs --execute # create or safely reuse
```

Provisioning uses the existing server credentials in `.env.local`. An existing
account is reused only when both its native_e2e marker and saved password exist.
It does not reset passwords, balances, transactions or holdings. It selects an
affordable unlocked team with no existing holding and saves the fixture in the
private credentials file. A username/identity mismatch fails rather than
modifying another account.

## Run the account flows

Use a disposable Android emulator with the fresh preview APK installed. The
runner defaults to emulator-5554; MAESTRO_E2E_DEVICE can select another emulator.
It refuses physical-device identifiers, enables Firebase debug mode, loads
credentials from the ignored file and retains redacted reports under the ignored
maestro-results directory. Credential steps have descriptive labels. Temporary
runner artifacts are private and removed after copying redacted diagnostics.

```sh
node scripts/run-native-account-flow.mjs session

# Record current ledger/holding state before the opt-in trade.
node scripts/verify-native-test-account.mjs --baseline
node scripts/run-native-account-flow.mjs trade --allow-trades
node scripts/verify-native-test-account.mjs --after-trade
```

Trading changes this account's hosted ledger and activation flag. A round trip
leaves BUY and SELL records; it does not erase its history. The runner performs
no automatic order retries. If a test fails after submission, inspect Activity
and the hosted verifier before replaying; an interrupted run can leave a share
open. Never reset or provision over the shared reviewer/customer accounts.

The verification script checks the dedicated Auth identity and marker, profile
identity, exactly one new one-share BUY and SELL for the fixture, no remaining
fixture holding, the durable first-trade flag, and balance reconciliation against
all new ledger entries, including game rewards.

## Execution results

The fresh locally built preview APK is 2.0.0/build 23 from commit b06247e. Its
guest smoke and signup validation flows passed. The dedicated session flow also
passed login, all tabs, two preserved-session restarts, logout and guest relaunch.
The first session attempt exposed a flow ordering issue: the daily reward modal
hid Home from accessibility. Login now waits for Home or Continue, dismisses a
reward if present, then checks navigation and the expected username.

The trade flow passed quantity controls, disabled selling without a position,
one-share buy confirmation and Activity entry, owned quantity, sale completion,
sell Activity entry and the final empty holding. Hosted verification confirms
exactly one new BUY and SELL at 24.82 Sporty Coins each, zero remaining holdings,
and the durable first-trade flag set. The ending balance is 1,080 Sporty Coins:
the standard 1,000 plus the daily visit reward of 5 and ordinary game bonuses of
25 and 50. Both trade amounts cancel out, and every balance change reconciles
with the five-row ledger.

All four authored native flows have now passed on this APK. The trade guard's
first execution uncovered a Maestro expression parsing issue before login or
order submission; its regex quantifier braces were replaced with a separate
length check and a brace-free character regex. Seventy-four unit tests, native
structural/parser validation, and root/mobile types and lint also pass. Retained
native artifacts were scanned and contain no test password. Firebase debug
mode keeps this emulator's Analytics traffic distinct from ordinary reporting;
these UI/ledger checks do not prove Google Ads attribution or conversion upload.

## Daily free-share fixtures — 2026-10-07

The daily reward tests use separate accounts marked `native_e2e`, with public
usernames `daily_share_new` and `daily_share_merge`. Credentials stay in ignored,
owner-only files; the native runner reads `.env.maestro.daily-share.local`.
The original Android account and store reviewer are not reused for these grants.

```sh
node scripts/verify-daily-share-rewards.mjs           # dry run
node scripts/verify-daily-share-rewards.mjs --execute # provision/reuse and verify
node scripts/run-native-account-flow.mjs daily       # requires an unseen reward
```

Hosted verification is safely repeatable: it checks same-day replay, six
concurrent opens, holding cost basis and merging, zero-coin BONUS accounting,
stable timezone, earned totals, RLS and internal helper permissions. Gifted
shares do not set first-trade eligibility or count as BUY/SELL transactions.
The merge fixture creates ordinary trades only on its dedicated test account.
No account balances, reward history or activation flags are reset.

The native flow passed on Android preview OTA
`e7b86b42-7cd2-4e42-8eaf-ec7367a49412`: ready card, reveal, restart before
acknowledgement, View team, and restart after acknowledgement. The fresh fixture
received one Atlanta Braves share at 5.04 Sporty Coins. Its reveal is now
acknowledged; replay this UI flow on the next eligible day with an unseen share,
not by deleting reward history. Hosted verification passed again after the
native run without creating another daily grant. Screenshots and redacted
reports remain in `maestro-results/daily-share-1791379970564`.
