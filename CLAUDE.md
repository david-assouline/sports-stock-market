# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Sporty Stocks - A Next.js 15 application using Supabase (PostgreSQL + Auth), and TypeScript with strict type safety.

## Stack & Architecture

- **Framework**: Next.js 15 with App Router and Turbopack
- **Database**: Supabase (PostgreSQL)
- **Authentication**: Supabase Auth
- **Email**: Resend
- **Validation**: Zod
- **Styling**: Tailwind CSS v4
- **UI Components**: shadcn/ui
- **Type Safety**: TypeScript with strict null checks and noUncheckedIndexedAccess
- **Analytics**: Vercel Analytics + Google Analytics 4
- **Architecture Pattern**: Server Actions (no explicit API routes)

## Development Commands

```bash
# Development server with Turbopack
# Runs type-check first, then starts dev server
npm run dev

# Production build with Turbopack
# Runs type-check, then builds (fails on type errors)
npm run build

# Production server
npm start

# Lint (ESLint with Next.js config)
npm run lint

# Git hooks setup
npm run prepare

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

Error output includes:

- File path (clickable in most terminals like VS Code, iTerm2, Windows Terminal)
- Line and column numbers
- Error description
- Code snippet with error highlighted

**Recommended workflow**: Run `npm run type-check` in a separate terminal while developing to see type errors in real-time.

## Authentication Setup

This app uses Supabase Auth with the following configuration:

### Environment Variables Required

Copy `.env.example` to `.env.local` and fill in your Supabase credentials from [supabase.com](https://supabase.com):

```bash
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
```

### Authentication Flow

- **Public Routes**: `/`, `/sign-in`, `/sign-up`, `/privacy`, `/terms`, `/contact`
- **Protected Routes**: `/dashboard` and all other routes require authentication
- **Middleware**: Configured in `src/middleware.ts` using Supabase session handling
- **After Sign-in/Sign-up**: Users redirect to `/dashboard`

### Key Files

- `src/middleware.ts` - Route protection configuration
- `src/lib/supabase/middleware.ts` - Supabase session handling middleware
- `src/lib/supabase/client.ts` - Browser Supabase client
- `src/lib/supabase/server.ts` - Server Supabase client
- `src/app/sign-in/[[...sign-in]]/page.tsx` - Sign-in page
- `src/app/sign-up/[[...sign-up]]/page.tsx` - Sign-up page
- `src/app/auth/callback/route.ts` - OAuth callback handler
- `src/app/layout.tsx` - Root layout

## Database Schema

The PostgreSQL schema is defined in `supabase/migrations/001_initial_schema.sql` and includes:

### Tables

- `users` - User profiles linked to Supabase Auth
- `teams` - Sports teams (NFL, NHL)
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

## Analytics Setup

This app uses both Vercel Analytics and Google Analytics 4 for comprehensive tracking.

### Environment Variables Required

Add your Google Analytics Measurement ID to `.env.local`:

```bash
NEXT_PUBLIC_GA_MEASUREMENT_ID=G-XXXXXXXXXX
```

Get your Measurement ID from [Google Analytics](https://analytics.google.com/):

1. Create a GA4 property if you haven't already
2. Navigate to Admin > Data Streams > Your Web Stream
3. Copy the Measurement ID (format: G-XXXXXXXXXX)

### Key Files

- `src/components/google-analytics.tsx` - Google Analytics component with gtag.js integration
- `src/app/layout.tsx` - Root layout includes both Analytics providers

### How It Works

- **Google Analytics**: Tracks page views, events, and user behavior automatically via gtag.js
- **Vercel Analytics**: Tracks page views and Web Vitals metrics automatically
- Both analytics solutions work together without conflicts
- GA script loads using Next.js `Script` component with `afterInteractive` strategy for optimal performance
- If `NEXT_PUBLIC_GA_MEASUREMENT_ID` is not set, Google Analytics is disabled (useful for local development)

## Email Service (Resend)

This app uses Resend for transactional emails including referral emails.

### Environment Variables Required

Add your Resend API key to `.env.local`:

```bash
RESEND_API_KEY=re_...
```

Get your API key from [Resend Dashboard](https://resend.com/api-keys):

1. Sign up or log in to Resend
2. Navigate to API Keys section
3. Create a new API key
4. Copy the key (it starts with `re_`)

### Email Functionality

The app sends emails in the following scenarios:

1. **Referral Invitations**: Users can invite friends via email
   - Sent to: Invitee's email address
   - Includes: Referrer's name, invitation link, app overview
   - Function: `sendReferralInvitationEmail` in `src/lib/email/resend.ts`

2. **Referral Bonus Notifications**: Referrer receives email when their invitee makes first trade
   - Sent to: Referrer's email address
   - Includes: Bonus amount, referred user's name
   - Function: `sendBonusAwardedEmail` in `src/lib/email/resend.ts`

### Key Files

- `src/lib/email/resend.ts` - Email utility functions and Resend client initialization

### Email Sending Pattern

All email functions follow this pattern:

```typescript
export async function sendEmailFunction(
  params
): Promise<{ success: boolean; error?: string }> {
  if (!process.env.RESEND_API_KEY) {
    return { success: false, error: 'Email service not configured' }
  }

  try {
    const { error } = await resend.emails.send({
      from: 'Sporty Stocks <domain@resend.dev>',
      to: ['recipient@example.com'],
      subject: 'Email Subject',
      html: '...', // HTML template
    })

    if (error) {
      return { success: false, error: error.message }
    }

    return { success: true }
  } catch (error) {
    return { success: false, error: 'Failed to send email' }
  }
}
```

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
- Target: ES2017
- Module resolution: bundler

## Project Structure

```
src/
  app/                    # Next.js App Router pages and layouts
    layout.tsx            # Root layout with Geist fonts and Analytics
    page.tsx              # Home page
    globals.css           # Global styles with Tailwind
    auth/callback/        # OAuth callback handler
    sign-in/              # Sign-in page
    sign-up/              # Sign-up page
    dashboard/            # Main dashboard
    market/               # Stock market view
    portfolio/            # User portfolio
    leaderboard/          # Rankings
  lib/
    supabase/             # Supabase client utilities
      client.ts           # Browser client
      server.ts           # Server client
      middleware.ts       # Session middleware
      types.ts            # Database types
      repositories/       # Data access layer
    email/                # Email utilities
    config/               # App configuration
    services/             # Business logic services
  components/             # React components
```

## Architecture Notes

- **Server Actions**: Primary data mutation pattern (not API routes)
- **Supabase Client**: Direct Supabase client usage for database operations
- **Zod Validation**: All data validation uses Zod schemas
- **Font Loading**: Geist Sans and Geist Mono fonts via next/font/google
- **Row Level Security**: Database-level authorization via Supabase RLS

## Important Development Patterns

- Always validate user input with Zod before database operations
- Use Server Actions for data mutations instead of API routes
- Leverage TypeScript strict mode - handle null/undefined cases explicitly
- Use the Supabase repositories in `src/lib/supabase/repositories/` for data access
- All database operations use the Supabase client (not raw SQL)
