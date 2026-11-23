# Weekly app summary email

The website backend owns this job. Vercel Cron calls
`/api/cron/daily-app-digest`; it does not depend on Codex or a running laptop.
The recipient is `david.raphael.assouline@gmail.com` and the requested delivery
is **Sunday 11:00 America/Toronto**. The email covers the Sunday–Saturday week
that just ended, compared with the week before. (It was daily until 2026-11-23;
the route, table and RPC keep their `daily_` names.)

## Schedule and delivery

The UTC cron runs Sundays at 15:00, 16:00, 17:00 and 18:00. The endpoint accepts
ordinary scheduled runs only on Sunday between 11:00 and 13:59 Toronto time. This
delivers at 11 in both EST and EDT and permits hourly retries. Every run requires the existing
`CRON_SECRET` Bearer header; preview deployments never send.

A service-role-only `daily_app_digest_deliveries` row reserves each reporting
week, keyed by the week's last day (Saturday) in `report_day`. Concurrent runs lose the insert/compare-and-swap claim. Pending leases
expire after five minutes; failed attempts can retry. The rendered payload is
saved before sending so Resend retries reuse the same body and per-week
idempotency key. SENT rows prevent later duplicates. Resend acceptance is not
proof the recipient's inbox received the email; inspect Resend delivery status.

An authenticated manual request with `?send_now=1` sends the last complete
week's report immediately and still uses the same weekly duplicate guard. The
week ending 2026-11-21 already has a daily row from the old schedule, so a
manual send this week reports `already_sent`. Never expose or
paste CRON_SECRET into a URL, browser form, logs or documentation.

## Metrics

Database aggregates exclude native QA markers and sporty-e2e accounts:

- Account creation and completed onboarding (registrations) separately.
- Successful BUY/SELL count, unique traders, shares and Sporty Coin volume.
- Referral redemptions and first-buy activations.
- Signed-in players with a recorded app open during the week (distinct).
- Gifted daily shares and their award valuation.
- Lifetime account, registered-player and durable trader totals.
- Comparisons with the previous week for key database metrics.

GA4 mobile property `557174592` supplies Android/iOS `first_open`, active users,
sessions, `first_trade` and `invite_shared` events. Referrals sent counts recorded
successful email-invite actions and native referral-link shares. A share-sheet
event does not confirm recipient delivery (Android reports a shared action even
when the sheet is dismissed). Failed email sends do not record this event.
First opens are first launches per app
installation (including possible reinstalls), not exact Play/App Store download
counts. GA4 reports use the property's reporting timezone (currently
America/Los_Angeles); database metrics use Toronto midnight boundaries and handle 167/169-hour
DST weeks (the RPC accepts intervals up to 8 days). Analytics can arrive late and be revised. Developer traffic exclusion
follows GA4 property filters, whereas database QA exclusions are server-side.
Unconfigured/failed GA4 reads show Unavailable, never fabricated zero counts.
The owner's requested email format contains weekly metric rows only, with no
lifetime totals, analytics link or explanatory footer.

## Configuration

Existing server configuration: Supabase URL/service role, Resend API key and
CRON_SECRET. GA4 uses server-only `GA4_SERVICE_ACCOUNT_JSON` and optional
`GA4_PROPERTY_ID` (defaults to 557174592). Enable Google Analytics Data API in
the service account's project and give it Viewer access on this property.
The prepared existing service account is
`play-publisher@sportystocks.iam.gserviceaccount.com`, with No Cost Metrics and
No Revenue Metrics restrictions. No key material is tracked or sent to clients.

Read-only preview from the repository root:

```sh
npx tsx scripts/preview-daily-app-digest.ts --with-google
```

This writes `/tmp/sporty-weekly-summary.html` and `.txt` and sends nothing.
The Google option reads the existing ignored service account file locally.

Verification includes DST boundaries, unavailable-vs-zero handling, HTML
escaping, GA4 platform filtering and counts, and hosted aggregate reconciliation
against paginated source rows. Service-only RPC/delivery-table access is checked
against both anonymous and authenticated clients.

Website CLI deployments use the root `.vercelignore` allowlist to upload only
website source/configuration and shared brand code. Generated native frameworks,
local backups, credentials and marketing render artifacts are not website inputs.

## Production verification — 2026-10-07

Analytics Data API enabled and restricted Viewer access confirmed. Live GA4
reads succeeded. Production deployment `dpl_FYyBsD3SewyFU29zy5mMzArB5N6S`
is READY, and Vercel confirms the cron definition is enabled. The initial
October 6 summary was delivered by Resend; three concurrent invocations and
a later repeat produced one email. Requests without authorization returned 401.
87 unit tests, root typecheck/lint and local/hosted production builds passed.
