# Database Models - Sports Stock Market

This directory contains all Mongoose models and database utilities for the sports stock market app.

## Models

### Core Collections

#### `models/User.ts`

- **Collection**: `users`
- **Purpose**: Core user profile and current cash balance
- **Key fields**: `clerkId`, `email`, `balance`, `settings`
- **Indexes**: `clerkId` (unique), `email` (unique)

#### `models/Holding.ts`

- **Collection**: `holdings`
- **Purpose**: Current stock positions (what user owns right now)
- **Key fields**: `userId`, `teamId`, `quantity`, `averageCost`, `currentPrice`
- **Indexes**: `userId`, `teamId`, `userId + teamId` (unique)
- **Note**: This is NOT history - deleted when position is fully sold

#### `models/Transaction.ts`

- **Collection**: `transactions`
- **Purpose**: Complete audit trail of all trades and financial activity
- **Key fields**: `userId`, `type`, `teamId`, `amount`, `balanceAfter`
- **Types**: BUY, SELL, DEPOSIT, WITHDRAWAL, DIVIDEND, BONUS
- **Note**: Append-only, never modified after creation

#### `models/PortfolioHistory.ts`

- **Collection**: `portfolio_history`
- **Purpose**: Time-series snapshots for portfolio performance charts
- **Key fields**: `userId`, `totalValue`, `cashBalance`, `holdingsValue`, `snapshotAt`
- **Note**: Created periodically (e.g., daily) via cron job

### Supporting Collections

#### `models/Team.ts`

- **Collection**: `teams`
- **Purpose**: Team information (already implemented)
- **Key fields**: `full_name`, `sport`, `city`, `team_name`, `color`

## Utilities

### `mongoose.ts`

MongoDB connection handler using Mongoose with connection caching for serverless environments.

### `examples.ts`

Complete working examples of all database operations:

**User Operations**:

- `createUser()` - Create new user from Clerk webhook
- `getUserByClerkId()` - Fetch user by Clerk ID
- `updateUserBalance()` - Update cash balance

**Holdings Operations**:

- `getUserHoldings()` - Get all positions for user
- `getHolding()` - Get specific team holding
- `getPortfolioValue()` - Calculate total portfolio value
- `buyStock()` - Buy shares (with ACID transaction)
- `sellStock()` - Sell shares (with ACID transaction)
- `updateHoldingPrices()` - Update prices when team values change

**Transaction Operations**:

- `getUserTransactions()` - Get transaction history (paginated)
- `getTeamTransactions()` - Get all trades for a team
- `getTransactionStats()` - Analytics on buy/sell volume

**Portfolio History Operations**:

- `createPortfolioSnapshot()` - Create daily snapshot
- `getPortfolioHistory()` - Get snapshots for charts
- `getLatestSnapshot()` - Get most recent snapshot
- `cleanupOldSnapshots()` - Delete old data

## Architecture

See `ARCHITECTURE.md` for detailed explanation of:

- Why 4 separate collections (vs embedding)
- Data flow for buy/sell operations
- Indexing strategy
- ACID transactions with Mongoose
- Performance optimization tips

## Usage in Server Actions

Example of using in a Next.js Server Action:

```typescript
'use server'

import { auth } from '@clerk/nextjs/server'
import { buyStock } from '@/lib/db/examples'

export async function buyTeamShares(
  teamId: string,
  teamName: string,
  sport: Sport,
  quantity: number,
  price: number
) {
  const { userId } = await auth()

  if (!userId) {
    throw new Error('Unauthorized')
  }

  try {
    await buyStock(userId, teamId, teamName, sport, quantity, price)
    return { success: true }
  } catch (error) {
    return { success: false, error: error.message }
  }
}
```

## Type Safety

All models use `InferSchemaType<typeof Schema>` for TypeScript types:

```typescript
import type { User } from '@/lib/db/models/User'
import type { Holding } from '@/lib/db/models/Holding'
import type { Transaction } from '@/lib/db/models/Transaction'
import type { PortfolioSnapshot } from '@/lib/db/models/PortfolioHistory'
```

## Database Transactions

All multi-collection operations (buy/sell) use Mongoose sessions for ACID guarantees:

```typescript
import mongoose from 'mongoose'

const session = await mongoose.startSession()
try {
  await session.withTransaction(async () => {
    // All operations must include .session(session)
    await UserModel.updateOne(...).session(session)
    await HoldingModel.create([...], { session })
  })
} finally {
  await session.endSession()
}
```

**Important**: Requires MongoDB replica set (not standalone).

## Repository Pattern (Optional)

If you prefer the repository pattern like `repositories/user.ts`, you can move functions from `examples.ts` into dedicated repository files:

- `repositories/user.ts` - User CRUD
- `repositories/holding.ts` - Holdings management
- `repositories/transaction.ts` - Transaction queries
- `repositories/portfolio.ts` - Portfolio snapshots

## Next Steps

1. ✅ Models defined with Mongoose schemas
2. ✅ TypeScript types via InferSchemaType
3. ✅ Indexes configured in schemas
4. ✅ Example functions for all operations
5. ⏳ Implement Server Actions for buy/sell
6. ⏳ Create cron job for portfolio snapshots
7. ⏳ Add data validation in Server Actions
8. ⏳ Set up error handling and logging
