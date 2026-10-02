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
