# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Sporty Stocks - A Next.js 15 application using MongoDB, Clerk authentication, and TypeScript with strict type safety.

## Stack & Architecture

- **Framework**: Next.js 15 with App Router and Turbopack
- **Database**: MongoDB (no ORM, direct driver usage)
- **Authentication**: Clerk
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

This app uses Clerk for authentication with the following configuration:

### Environment Variables Required

Copy `.env.example` to `.env.local` and fill in your Clerk credentials from [dashboard.clerk.com](https://dashboard.clerk.com):

```bash
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=pk_test_...
CLERK_SECRET_KEY=sk_test_...
```

### Authentication Flow

- **Public Routes**: `/`, `/sign-in`, `/sign-up`
- **Protected Routes**: `/dashboard` and all other routes require authentication
- **Middleware**: Configured in `src/middleware.ts` using `clerkMiddleware`
- **After Sign-in/Sign-up**: Users redirect to `/dashboard`

### Key Files

- `src/middleware.ts` - Route protection configuration
- `src/app/sign-in/[[...sign-in]]/page.tsx` - Sign-in page with Clerk UI
- `src/app/sign-up/[[...sign-up]]/page.tsx` - Sign-up page with Clerk UI
- `src/app/market/page.tsx` - Protected market page for authenticated users
- `src/app/layout.tsx` - Root layout with ClerkProvider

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

This app uses Resend for transactional emails including user signup notifications and referral emails.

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

1. **New User Signup**: Admin receives notification email when a new user signs up
   - Sent to: `david.raphael.assouline@gmail.com`
   - Includes: user email, username, Clerk ID, starting balance, signup time
   - Triggered in: `src/app/api/webhooks/clerk/route.ts` (user.created event)

2. **Referral Invitations**: Users can invite friends via email
   - Sent to: Invitee's email address
   - Includes: Referrer's name, invitation link, app overview
   - Function: `sendReferralInvitationEmail` in `src/lib/email/resend.ts`

3. **Referral Bonus Notifications**: Referrer receives email when their invitee makes first trade
   - Sent to: Referrer's email address
   - Includes: Bonus amount, referred user's name
   - Function: `sendBonusAwardedEmail` in `src/lib/email/resend.ts`

### Key Files

- `src/lib/email/resend.ts` - Email utility functions and Resend client initialization
- `src/app/api/webhooks/clerk/route.ts` - Clerk webhook handling (includes new user email notification)

### How It Works

- **Resend Client**: Initialized once in `src/lib/email/resend.ts` using the API key
- **New User Emails**: Triggered automatically via Clerk webhook when `user.created` event fires
- **Error Handling**: Email failures don't block user creation - errors are logged but webhook succeeds
- **Email Templates**: All emails use HTML templates with inline CSS for consistent styling
- If `RESEND_API_KEY` is not set, email functions return error but don't crash the application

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
  app/               # Next.js App Router pages and layouts
    layout.tsx       # Root layout with Geist fonts and Analytics
    page.tsx         # Home page
    globals.css      # Global styles with Tailwind
```

## Architecture Notes

- **Server Actions**: Primary data mutation pattern (not API routes)
- **No ORM**: Direct MongoDB driver usage for database operations
- **Zod Validation**: All data validation uses Zod schemas
- **Font Loading**: Geist Sans and Geist Mono fonts via next/font/google

## MongoDB MCP Integration

This project has MongoDB MCP (Model Context Protocol) configured for database operations through Claude Code.

### Available MCP Tools

The MongoDB MCP provides direct database access tools:

- `list-databases` / `list-collections` - Explore database structure
- `collection-schema` / `collection-indexes` - Inspect collection details
- `find` / `aggregate` - Query data
- `insert-many` / `update-many` / `delete-many` - Modify data
- `count` / `db-stats` / `collection-storage-size` - Get statistics
- `explain` - Analyze query performance
- `export` - Export data in EJSON format
- `create-collection` / `drop-collection` / `rename-collection` - Manage collections
- `create-index` - Optimize queries
- `mongodb-logs` - View MongoDB server logs

### MCP Usage Guidelines

- Use MCP tools for database exploration, debugging, and data analysis
- Always validate data with Zod before using MCP insert/update operations
- Prefer MCP tools for quick database queries during development
- Application code should still use MongoDB driver directly (not MCP)
- MCP is for development assistance only - not for production runtime

## Important Development Patterns

- Always validate user input with Zod before database operations
- Use Server Actions for data mutations instead of API routes
- Leverage TypeScript strict mode - handle null/undefined cases explicitly
- All database operations go through MongoDB driver directly (no ORM abstraction)
