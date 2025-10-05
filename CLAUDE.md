# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Sports Stock Market - A Next.js 15 application using MongoDB, Clerk authentication, and TypeScript with strict type safety.

## Stack & Architecture

- **Framework**: Next.js 15 with App Router and Turbopack
- **Database**: MongoDB (no ORM, direct driver usage)
- **Authentication**: Clerk
- **Validation**: Zod
- **Styling**: Tailwind CSS v4
- **UI Components**: shadcn/ui
- **Type Safety**: TypeScript with strict null checks and noUncheckedIndexedAccess
- **Analytics**: Vercel Analytics
- **Architecture Pattern**: Server Actions (no explicit API routes)

## Development Commands

```bash
# Development server with Turbopack
npm run dev

# Production build with Turbopack
npm build

# Production server
npm start

# Lint (ESLint with Next.js config)
npm run lint

# Git hooks setup
npm run prepare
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
