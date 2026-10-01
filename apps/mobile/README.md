# Sporty Stocks — mobile app

Expo (SDK 57) + Expo Router app for iOS and Android. Brand tokens, coin
formatting and team-color rules come from `../../packages/brand`.

## Run

```bash
npm install
npx expo start --ios
```

Needs `apps/mobile/.env.local` (git-ignored):

```
EXPO_PUBLIC_SUPABASE_URL=...
EXPO_PUBLIC_SUPABASE_ANON_KEY=...
# optional, defaults to https://sportystocks.com
EXPO_PUBLIC_API_URL=...
```

Sign in with the shared test account: see `docs/test-account.md` at the repo root.

## Rules

- Money only moves through database functions (`execute_buy`, `execute_sell`);
  users cannot write balances or holdings directly.
- Amounts are Sporty Coins (`<Coins>` / `formatCoins`), never dollars.
- Apple and Google sign-in need a development build (not Expo Go).

## Checks

```bash
npx tsc --noEmit
npx expo lint
npx expo-doctor
```
