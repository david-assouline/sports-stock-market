# Test account (QA + App Review)

One permanent, shared account for signing in to the mobile app during testing,
and the demo login Apple and Google ask for during store review.

**The login lives in `docs/test-account.credentials.md`.** That file is
git-ignored because the account signs in to production. Keep a copy in the
team password manager too.

|              |                                                        |
| ------------ | ------------------------------------------------------ |
| Email        | `appreview@sportystocks.com`                           |
| Password     | In `docs/test-account.credentials.md`                  |
| Username     | `appreview`                                            |
| Sign in with | Email + password (Sign in tab)                         |
| Project      | Hosted Supabase (production). It is a real player row. |

## One-time setup

The account is created once, by the owner:

```bash
npx tsx scripts/seed-test-account.ts --execute
```

This creates the account (pre-confirmed, no inbox needed), seeds it, and writes
the login to `docs/test-account.credentials.md`. After that, just sign in with
it. Without `--execute` the script is a dry run that writes nothing.

## What it starts with

- **1,000 SC** balance (the new-player starting balance).
- **Three positions** (about half the balance) bought through the real
  `execute_buy` RPC, so holdings and transactions behave exactly like a real
  player's: a mid-priced unlocked NBA, NFL and NHL team at setup time.
- **14 daily portfolio snapshots**, so the Home chart has history.

## Using it

- **Simulator / device:** open the app → **Sign in** → the email and password
  from the credentials doc.
- **Store review:** paste the same login into App Store Connect → App Review
  Information → Sign-in required, and Google Play Console → App content → App
  access.

## Keeping it usable

- Trades made while testing stick, like any account. To put it back to the
  starting state, re-run the setup command; it keeps the same password.
- **Profile → Delete account** really deletes it. Re-run the setup command to
  recreate it.
- It appears on the public leaderboard like any player.
