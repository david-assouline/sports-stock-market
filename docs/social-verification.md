# Social verification — 2026-10-02

## Verified

- Hosted `scripts/verify-social.sql` runs authenticated-role fixtures in one rolled-back transaction. It verifies 100 SC to each player after a first buy, exactly two bonus ledger entries, no repeated payout, immediate completion for a code redeemed after a buy within the eligibility window, self/invalid/duplicate/expired-code rejection, mutual auto-follow, follow permissions/lists, public gameplay amounts and leaderboard baseline.
- Invite email reservations enforce duplicate-address and ten-per-day limits. Internal completion/reservation RPCs cannot be called by authenticated clients.
- Native invite share: owner confirmed the sheet contains `https://www.sportystocks.com/i/UY6MFY` and the correct 100 SC offer.
- Native rank share: owner confirmed an image preview appears. No external social post was sent.
- The live public invite for that code resolves to a valid landing page with the correct custom-scheme URL and installation/code-entry fallback.
- Both website hosts serve the iOS association file with HTTP 200/application-json and the expected team/bundle ID. Native iOS configuration has matching associated domains. Android association file is served with the existing package/certificate fingerprint; correspondence to the eventual release signing certificate has not been independently checked.
- Unauthenticated email API request returns 401.
- Owner authorized one invite email to the Gmail test inbox. The real email template was sent from the kingace account using a real invite code, after the production reservation RPC; Resend accepted it. This checks reservation/template/provider together, separately from the HTTP Bearer-token guard. Owner confirmed receipt and email → website → “Open in the app” returning to Sporty Stocks.
- Thirteen auth/invite link regression tests pass; mobile/web TypeScript and lint pass.

## Fixes

- Exact invite-link parsing rejects unrelated hosts, extra path segments, malformed codes and auth callback URLs. Custom scheme, public HTTPS and Expo development invite URLs work. The invite route applies the same strict validation.
- Invite sharing disables repeated taps while opening and shows an error on failure.

## Remaining hands-on checks

- Fresh signed-out invite → sign-up/confirmation → onboarding → first trade as one uninterrupted native flow. Backend payout and auth navigation are covered separately; that is not evidence of a complete device round trip.
- Native position and sale share-card previews, cancellation and fallback on a device without image sharing.
- HTTPS universal-link OS dispatch on a signed installed build; association configuration alone does not prove dispatch. Physical Android checks remain deferred by the owner.

No real trades, referral rewards or season payouts were executed for the SQL fixtures. They were rolled back. The authorized email reservation is retained as a real send attempt. No commit/push or store publication performed.
