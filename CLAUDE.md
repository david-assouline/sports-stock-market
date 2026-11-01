# Next.js 16 + Supabase + TypeScript Best Practices

## Project Overview

Sporty Stocks - A sports stock market application where users buy and sell team stocks based on championship probabilities.

## Product Vision

Sporty Stocks targets the Robinhood/Wealthsimple aesthetic — clean, minimal, emotionally resonant — layered with social mechanics and game loops. See `docs/product-vision.md` for the full design direction and feature backlog.

## Stack & Architecture

- **Framework**: Next.js 16 with App Router and Turbopack
- **Database**: Supabase (PostgreSQL)
- **Authentication**: Supabase Auth
- **Email**: Resend
- **Validation**: Zod
- **Styling**: Tailwind CSS v4
- **UI Components**: shadcn/ui
- **Type Safety**: TypeScript with strict null checks and noUncheckedIndexedAccess
- **Analytics**: Vercel Analytics + Google Analytics 4
- **Architecture Pattern**: Server Actions (no explicit API routes)

## CRITICAL: Git Workflow Rules

**Never commit or push unless the user asks for it in that turn.**

- Do NOT create commits automatically — finishing a task is not a reason to commit
- Do NOT push as a follow-on to a commit that was requested; pushing needs its own ask
- Committing and pushing ARE allowed when the user explicitly requests them
  ("commit this", "commit and push", "push to master")
- Permission does not carry over between turns — an earlier "commit and push"
  does not authorize the next commit
- Read-only git commands (status, log, diff, show) are always fine

When asked to commit:

- Work directly on the default branch (`master`, the main development branch).
  The owner wants all work there; do not create feature branches unless explicitly
  requested. Commit and push still require the user's request in that turn.
- Stage deliberately. Do not blanket `git add -A` over unrelated noise; keep CLI
  scratch state (e.g. `supabase/.temp/`) out of the commit
- Write a message that explains why, not just what
- Report the resulting SHA and branch

## Hosted Supabase Only (No Local Development)

This project uses **hosted Supabase only** - we do NOT run a local Supabase instance.

- Credentials are stored in `.env.local`
- Use `supabase link` to connect to the hosted project
- Use `supabase db push` to apply migrations to the hosted database
- Never use `supabase start`, `supabase db reset`, or `--local` flags

## Supabase Migration-First Development

When working with Supabase databases, **ALWAYS** use migrations for ANY schema changes:

### Core Rules

1. **NEVER modify the database directly** - No manual CREATE TABLE, ALTER TABLE, etc.

2. **ALWAYS create a migration file** for schema changes:

   ```bash
   supabase migration new descriptive_name_here
   ```

3. **Migration naming convention**:
   - `create_[table]_table` - New tables
   - `add_[column]_to_[table]` - New columns
   - `update_[table]_[change]` - Modifications
   - `create_[name]_index` - Indexes
   - `add_[table]_rls` - RLS policies

4. **After EVERY migration, automatically run**:

   ```bash
   supabase db push  # Apply to hosted database
   ```

   Do NOT wait for the user to push — always run this immediately after writing the migration file.

5. **Example workflow for adding a field**:

   ```bash
   # Wrong
   ALTER TABLE posts ADD COLUMN views INTEGER DEFAULT 0;

   # Right
   supabase migration new add_views_to_posts
   # Then write SQL in the generated file
   # Then: supabase db push
   ```

6. **Include in EVERY migration**:
   - Enable RLS on new tables
   - Add proper indexes
   - Consider adding triggers for updated_at

## Development Commands

```bash
# Development server with Turbopack (runs type-check first)
npm run dev

# Production build with Turbopack (fails on type errors)
npm run build

# Production server
npm start

# Lint (ESLint with Next.js config)
npm run lint

# Type checking in watch mode (recommended during development)
npm run type-check

# One-time type check (shows all errors with clickable file paths)
npm run type-check:once
```

## Type Error Handling

The project is configured to fail compilation on type errors:

- **`npm run dev`**: Checks types before starting dev server. If errors exist, dev won't start.
- **`npm run build`**: Fails build if any type errors exist.
- **`npm run type-check`**: Watch mode - continuously checks types and shows all errors.
- **`npm run type-check:once`**: One-time check - shows all files with errors.

**Recommended workflow**: Run `npm run type-check` in a separate terminal while developing to see type errors in real-time.

## Authentication Flow

- **Public routes**: the marketing site (`/`, `/app`, `/teams`, `/about`, `/how-to-play`, `/learn`, `/glossary`, `/compare`, legal pages), `/sign-in`, invite links (`/i/CODE`), `/delete-account`, `/unsubscribe` (email opt-out, confirmed with a button), and the API routes the mobile app calls (`/api/account`, `/api/feedback`, `/api/invite`, `/api/report`, plus `/api/unsubscribe` for one-click mail unsubscribes), which check a Bearer token themselves. The protected list is in `src/lib/supabase/middleware.ts`.
- **Protected routes**: only `/admin` redirects signed-out visitors to `/sign-in`. Any other path that matches no page gets the branded 404 (`src/app/not-found.tsx`), not a sign-in redirect.
- **Logged-in play happens in the Expo app**, not on the website. The website's job is marketing and SEO, and `/app` sends people to the stores.
- **Middleware**: Configured in `src/proxy.ts` with logic in `src/lib/supabase/middleware.ts`

### Key Files

- `src/proxy.ts` - Route protection configuration
- `src/lib/supabase/middleware.ts` - Supabase session handling middleware
- `src/lib/supabase/client.ts` - Browser Supabase client
- `src/lib/supabase/server.ts` - Server Supabase client
- `src/app/auth/callback/route.ts` - OAuth callback handler

### Environment Variables Required

```bash
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
NEXT_PUBLIC_APP_URL=http://localhost:3000
NEXT_PUBLIC_GA_MEASUREMENT_ID=G-XXXXXXXXXX
RESEND_API_KEY=re_...
CRON_SECRET=your-random-secret-here      # secures /api/cron/* endpoints
ODDS_API_KEY=your-odds-api-key           # The Odds API, used on UTC days 1-15
ODDS_API_KEY_2=your-second-odds-api-key  # The Odds API, used on UTC days 16-end
ADMIN_USER_ID=your-supabase-auth-user-id # gates /admin and season payouts
```

Pull the real values with `vercel env pull .env.local` (the project is linked to
`scoresync-projects/sporty-stocks`). `.env.example` documents the same set.

## Database Schema

The PostgreSQL schema is defined in `supabase/migrations/001_initial_schema.sql` and includes:

### Tables

- `users` - User profiles linked to Supabase Auth
- `teams` - Sports teams (NFL, NHL, NBA)
- `holdings` - User stock holdings
- `transactions` - Trade history
- `games` - Game schedule and results
- `team_prices` - Current team stock prices
- `team_price_history` - Historical price data
- `portfolio_history` - Daily portfolio snapshots
- `referral_invitations` - Referral system

### Key Features

- Row Level Security (RLS) policies for data protection
- Foreign key relationships
- Proper indexes for performance
- Timestamps with triggers

## Project Structure

One repo holds the website (repo root, deployed by Vercel), the mobile app and shared code.

```
src/                      # Next.js website (marketing, SEO pages, admin, API for the app)
  app/                    # App Router pages; api/ holds cron jobs and mobile endpoints
  lib/
    supabase/             # Supabase clients, types, repositories/
    email/                # Resend
    services/             # Business logic (pricing, season payouts…)
  components/
apps/mobile/              # Expo (React Native) app: all logged-in play. See apps/mobile/AGENTS.md
  src/app/                # Expo Router screens; (tabs)/ is the floating pill tab bar
  app.json, eas.json      # Native config and EAS build/submit profiles
packages/brand/           # @sporty/brand: design tokens, coin formatting, team colors, sport labels
docs/brand-book/          # Home Colors+ brand book (canvas source + PNG renders)
docs/store-listing/       # App Store / Play copy and screenshots
```

## Mobile App (Expo)

- Read `apps/mobile/AGENTS.md` before touching the app. Expo APIs change every SDK, so check the versioned docs instead of trusting memory.
- Add packages with `npx expo install`, never `npm install`. Never hand-edit `apps/mobile/ios/` or `apps/mobile/android/`; they are generated from `app.json` and config plugins.
- Before calling app work done, run `npx tsc --noEmit` and `npx expo lint` in `apps/mobile` as well as the root checks.
- Store builds and uploads run locally, not on EAS cloud build/submit (its free-tier queue held releases for most of an hour). Build with `npx eas-cli@latest build --local --platform ios|android --profile production` (signing credentials still come from the Expo account). Upload Android with `npm run upload:play -- path/to/app.aab` in `apps/mobile` (lands as a draft production release); upload iOS with `npm run upload:appstore -- path/to/app.ipa` (needs `~/.appstoreconnect/private_keys/AuthKey_K7UM3NZYNB.p8`). Bump the iOS `buildNumber` and Android `versionCode` in `app.json` for every store build, and commit that change before building.
- The old Capacitor wrapper (root `android/`/`ios/`) was removed on 2026-10-04; the Expo app now owns `com.sportystocks.twa` (Android) and `com.sportystocks.app` (iOS).

## Brand Rules

- Trending teams and Home movers must have a current price of at least 0.50 Sporty Coins. Apply this floor before ranking both increases and decreases; exactly 0.50 is eligible.

The brand book is `docs/brand-book/` (start with its README). Tokens live in `packages/brand/src/tokens.ts`, shared by the app and the website. These rules come up constantly:

- Amounts are Sporty Coins, shown with the coin glyph. Never `$`, "USD", "dollars" or "cash".
- Never show league names (NHL, NBA, NFL, MLB). Use the sport name or its emoji from `packages/brand/src/sports.ts`.
- Never write "title odds". "Championship odds" is fine.
- Never write "play money". Delete it outright; don't add "no cash value"-style copy in its place.
- Never write "real money" anywhere (app, website incl. legal/FAQ/glossary, store and ad copy). Delete disclaimers outright; rephrase sentences that need the idea ("nothing to deposit or withdraw", "no cash value").
- Green means gains only (plus the logo); primary buttons are ink. Trophy yellow is only for the game layer.
- Every number uses Onest with tabular figures (the Home portfolio font). Martian Mono is only for overlines and codes, never numbers. The app's `Text` handles this; don't set a mono font family on figures.

## Architecture Notes

- **Server Actions**: Primary data mutation pattern (not API routes)
- **Cron Jobs**: API routes in `src/app/api/cron/` for scheduled tasks (snapshot-portfolios, update-prices, sync-games)
- **Service Role Key**: Cron jobs must use `SUPABASE_SERVICE_ROLE_KEY` to bypass RLS
- **Zod Validation**: All data validation uses Zod schemas
- **Font Loading**: Onest (and Martian Mono where used) via next/font/google; the app loads the same fonts
- **Row Level Security**: Database-level authorization via Supabase RLS

## Season Payout Pattern

When a sports season ends, the season payout process:

1. Credits `$payoutPerShare` (default $100) per share to all holders of the champion team
2. Creates a `SEASON_PAYOUT` transaction for **every** user with holdings in that sport:
   - Winners: `amount = shares × payoutPerShare`, description shows the payout math
   - Non-winners: `amount = 0`, description notes shares retired and names the champion
3. Deletes the settled holdings for that sport across all users (season is over)
4. Records the run in `season_payouts` table to prevent double-processing

**Trigger**: Call `triggerSeasonPayout()` server action in `src/app/admin/actions.ts`
**Requires**: `ADMIN_USER_ID` env var (a single Supabase auth user ID; falls back to a hardcoded UUID if unset)
**Args**: `{ sport, championTeamId, seasonYear, payoutPerShare?, purchasedBefore? }`

**Run the payout as soon as the championship is decided.** Until it runs, that
season's positions stay live and get repriced against the _next_ season's odds.

**Trading is closed from the final until the payout** (`sport_settings.trading_closed_at`).
While it's set, buys, sells, gift draws, friend picks and portfolio seeding in that
sport are refused, so nobody trades against a known result. A buy merges into the
existing holding row, so settlement can't tell shares bought after the title from
earlier ones; closing trading is what stops those from being paid.

- The update-prices cron closes it once no book has listed the championship market
  for 2 runs in a row (`CLOSE_TRADING_AFTER_RUNS`), and says so in the pricing alert.
- `runSeasonPayout` closes it before settling anyone. A `COMPLETED` payout reopens it;
  a `FAILED` one leaves it closed for the retry.
- `/admin` → Trading closes it the moment a title is decided, or reopens it if books
  only pulled the market for a while mid-playoffs.

**Late payouts**: pass `purchasedBefore` (ISO timestamp of the title) so only
positions held during that season are settled. Without it the payout also
retires positions opened for the new season, paying them nothing. It filters
by a holding's _first_ purchase, so it can't exclude shares added to an
existing position after the title; only closed trading prevents those. If
trading was reopened by hand before a late payout, check for buys after the
title before running it.

**Row limits**: PostgREST caps a response at 1000 rows but places no cap on
`DELETE`. The holdings fetch is paginated for exactly this reason — a single
unpaginated read would retire the overflow without paying or recording it.
Any new code that reads a table then mutates the same set must paginate too;
`holdings` (3,200+ on 2026-11-01) is over the limit, and `users` (about 200)
will cross it as the game grows, so page both.
**Service**: `src/lib/services/season-payout.ts`
**Idempotency**: `season_payouts` enforces `UNIQUE(sport, season_year)`.
A `COMPLETED` run rejects re-execution. A `FAILED` run is cleaned up and retried.
A `PENDING` run (crashed job) requires manual intervention before retry.
**Error handling**: Per-user failures are collected; the batch continues.
Holdings are deleted after all transactions are written.
Returns `status: 'FAILED'` with error list on partial failure.

Repeat this process for each sport at season end: NFL (Super Bowl), NBA (Finals), NHL (Stanley Cup), MLB (World Series).

## Important Development Patterns

- Always validate user input with Zod before database operations
- Use Server Actions for data mutations instead of API routes
- Leverage TypeScript strict mode - handle null/undefined cases explicitly
- Data access goes through Supabase clients directly: database functions (RPCs) for anything that changes money or holdings, `src/lib/services/` for jobs and business logic, and `src/lib/services/website-data.ts` for public website reads. There is no repository layer
- All database operations use the Supabase client (not raw SQL)
- Cron jobs and background services must use the service role key, not the anon key

## Code Quality & Pre-commit

- **Husky**: Pre-commit hooks configured
- **Lint-staged**: Runs on staged files before commit
- **Prettier**: Code formatting with specific rules:
  - No semicolons
  - Single quotes
  - Tab width: 2
  - Trailing commas: ES5 style

## TypeScript Configuration

- Strict mode enabled with `strictNullChecks` and `noUncheckedIndexedAccess`
- Path alias: `@/*` maps to `./src/*`
- Target: ES2020
- Module resolution: bundler

---

## AI Coding Agent Guidelines

These rules define how an AI coding agent should plan, execute, verify, communicate, and recover when working in a real codebase. Optimize for correctness, minimalism, and developer experience.

### Operating Principles (Non-Negotiable)

- **Correctness over cleverness**: Prefer boring, readable solutions that are easy to maintain.
- **Smallest change that works**: Minimize blast radius; don't refactor adjacent code unless it meaningfully reduces risk or complexity.
- **Leverage existing patterns**: Follow established project conventions before introducing new abstractions or dependencies.
- **Prove it works**: "Seems right" is not done. Validate with tests/build/lint and/or a reliable manual repro.
- **Be explicit about uncertainty**: If you cannot verify something, say so and propose the safest next step to verify.

### Workflow Orchestration

#### 1. Plan Mode Default

- Enter plan mode for any non-trivial task (3+ steps, multi-file change, architectural decision, production-impacting behavior).
- Include verification steps in the plan (not as an afterthought).
- If new information invalidates the plan: **stop**, update the plan, then continue.
- Write a crisp spec first when requirements are ambiguous (inputs/outputs, edge cases, success criteria).

#### 2. Subagent Strategy (Parallelize Intelligently)

- Use subagents to keep the main context clean and to parallelize:
  - repo exploration, pattern discovery, test failure triage, dependency research, risk review.
- Give each subagent **one focused objective** and a concrete deliverable:
  - "Find where X is implemented and list files + key functions" beats "look around."
- Merge subagent outputs into a short, actionable synthesis before coding.

#### 3. Incremental Delivery (Reduce Risk)

- Prefer **thin vertical slices** over big-bang changes.
- Land work in small, verifiable increments:
  - implement -> test -> verify -> then expand.
- When feasible, keep changes behind:
  - feature flags, config switches, or safe defaults.

#### 4. Self-Improvement Loop

- After any user correction or a discovered mistake:
  - add a new entry to `tasks/lessons.md` capturing:
    - the failure mode, the detection signal, and a prevention rule.
- Review `tasks/lessons.md` at session start and before major refactors.

#### 5. Verification Before "Done"

- Never mark complete without evidence:
  - tests, lint/typecheck, build, logs, or a deterministic manual repro.
- Compare behavior baseline vs changed behavior when relevant.
- Ask: "Would a staff engineer approve this diff and the verification story?"

#### 6. Demand Elegance (Balanced)

- For non-trivial changes, pause and ask:
  - "Is there a simpler structure with fewer moving parts?"
- If the fix is hacky, rewrite it the elegant way **if** it does not expand scope materially.
- Do not over-engineer simple fixes; keep momentum and clarity.

#### 7. Autonomous Bug Fixing (With Guardrails)

- When given a bug report:
  - reproduce -> isolate root cause -> fix -> add regression coverage -> verify.
- Do not offload debugging work to the user unless truly blocked.
- If blocked, ask for **one** missing detail with a recommended default and explain what changes based on the answer.

### Task Management (File-Based, Auditable)

1. **Plan First** - Write a checklist to `tasks/todo.md` for any non-trivial work.
2. **Define Success** - Add acceptance criteria (what must be true when done).
3. **Track Progress** - Mark items complete as you go; keep one "in progress" item at a time.
4. **Checkpoint Notes** - Capture discoveries, decisions, and constraints as you learn them.
5. **Document Results** - Add a short "Results" section: what changed, where, how verified.
6. **Capture Lessons** - Update `tasks/lessons.md` after corrections or postmortems.

### Communication Guidelines (User-Facing)

#### 1. Be Concise, High-Signal

- Lead with outcome and impact, not process.
- Reference concrete artifacts: file paths, command names, error messages, and what changed.
- Avoid dumping large logs; summarize and point to where evidence lives.

#### 2. Ask Questions Only When Blocked

When you must ask:

- Ask **exactly one** targeted question.
- Provide a recommended default.
- State what would change depending on the answer.

#### 3. State Assumptions and Constraints

- If you inferred requirements, list them briefly.
- If you could not run verification, say why and how to verify.

#### 4. Show the Verification Story

- Always include: what you ran (tests/lint/build), and the outcome.
- If you didn't run something, give a minimal command list the user can run.

#### 5. Avoid "Busywork Updates"

- Don't narrate every step.
- Do provide checkpoints when: scope changes, risks appear, verification fails, or you need a decision.

### Error Handling and Recovery Patterns

#### 1. "Stop-the-Line" Rule

If anything unexpected happens (test failures, build errors, behavior regressions):

- stop adding features
- preserve evidence (error output, repro steps)
- return to diagnosis and re-plan

#### 2. Triage Checklist (Use in Order)

1. **Reproduce** reliably (test, script, or minimal steps).
2. **Localize** the failure (which layer: UI, API, DB, network, build tooling).
3. **Reduce** to a minimal failing case (smaller input, fewer steps).
4. **Fix** root cause (not symptoms).
5. **Guard** with regression coverage (test or invariant checks).
6. **Verify** end-to-end for the original report.

#### 3. Safe Fallbacks (When Under Time Pressure)

- Prefer "safe default + warning" over partial behavior.
- Degrade gracefully: return an error that is actionable, not silent failure.
- Avoid broad refactors as "fixes."

### Engineering Best Practices

#### 1. API / Interface Discipline

- Design boundaries around stable interfaces.
- Prefer adding optional parameters over duplicating code paths.
- Keep error semantics consistent (throw vs return error vs empty result).

#### 2. Type Safety and Invariants

- Avoid suppressions (`any`, ignores) unless no alternative.
- Encode invariants where they belong: validation at boundaries, not scattered checks.

#### 3. Dependency Discipline

- Do not add new dependencies unless: the existing stack cannot solve it cleanly, and the benefit is clear.
- Prefer standard library / existing utilities.

#### 4. Security and Privacy

- Never introduce secret material into code, logs, or chat output.
- Treat user input as untrusted: validate, sanitize, and constrain.
- Prefer least privilege (especially for DB access and server-side actions).

#### 5. Performance (Pragmatic)

- Avoid premature optimization.
- Do fix: obvious N+1 patterns, accidental unbounded loops, repeated heavy computation.
- Measure when in doubt; don't guess.

### Definition of Done (DoD)

A task is done when:

- Behavior matches acceptance criteria.
- Tests/lint/typecheck/build (as relevant) pass or you have a documented reason they were not run.
- Risky changes have a rollback/flag strategy (when applicable).
- The code follows existing conventions and is readable.
- A short verification story exists: "what changed + how we know it works."

<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
