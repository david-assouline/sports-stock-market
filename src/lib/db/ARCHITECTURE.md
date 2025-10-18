# Database Architecture - Sports Stock Market

## Overview

This application uses **Mongoose** with **5 separate MongoDB collections** to efficiently handle user data, holdings, transactions, portfolio history, and game results with dividends for a sports stock market platform.

## Collection Structure

### 1. Users Collection (`users`)

**Purpose**: Core user profile and current state

**Contains**:

- Clerk authentication ID (primary identifier)
- Email, username
- Current cash balance
- User settings/preferences
- Timestamps

**Why separate**:

- Keeps user document small and fast
- Frequently accessed for balance checks
- No unbounded array growth

**Key queries**:

- Find user by `clerkId`
- Update balance

---

### 2. Holdings Collection (`holdings`)

**Purpose**: Current stock positions (what user owns right now)

**Contains**:

- User ID + Player ID (composite unique key)
- Quantity owned
- Average cost basis
- Current market price
- Calculated gain/loss
- Sport category

**Why separate**:

- Users can own 0 to hundreds of different players
- Frequently updated (on every buy/sell)
- Need to query "all holdings for user" efficiently
- Can delete when position is fully sold

**Key queries**:

- Get all holdings for a user
- Get specific holding (userId + playerId)
- Update quantity/price

**Important**: This is NOT transaction history - it's current positions only.

---

### 3. Transactions Collection (`transactions`)

**Purpose**: Complete audit trail of all financial activity

**Contains**:

- Transaction type (BUY, SELL, DEPOSIT, etc.)
- Player info (if stock transaction)
- Quantity and price details
- Total amount and fees
- Balance after transaction
- Status and timestamps

**Why separate**:

- **Append-only** - never modified after creation
- Can grow unbounded (millions of records per user)
- Essential for audit trails, tax reporting, debugging
- Different query patterns than current holdings

**Key queries**:

- Get user's transaction history (paginated, sorted by date)
- Get all transactions for a specific player
- Filter by transaction type or date range

**Important**: This is the source of truth for "what happened" - holdings can be reconstructed from transactions.

---

### 4. Portfolio History Collection (`portfolio_history`)

**Purpose**: Time-series snapshots for charts and performance tracking

**Contains**:

- Total portfolio value at a point in time
- Cash balance + holdings value breakdown
- Gain/loss metrics
- Optional per-player breakdown
- Snapshot timestamp

**Why separate**:

- Aggregated data for visualization
- Created periodically (e.g., daily via cron job)
- Different retention policy (can delete old snapshots)
- Optimized for time-series queries

**Key queries**:

- Get snapshots for last N days (for charts)
- Get all snapshots for a user

**Important**: This is derived/calculated data - can be regenerated from transactions + current prices.

---

### 5. Games Collection (`games`)

**Purpose**: Track game results and manage dividend distribution

**Contains**:

- Game information (teams, date, sport)
- Game results (scores, winner, status)
- Dividend configuration (amount per share)
- Dividend processing status (processed flag, timestamp)
- Processing metadata (recipients count, total paid)

**Why separate**:

- Decouples game data from user/holding data
- Can track games before they're played (SCHEDULED status)
- Prevents duplicate dividend processing (idempotency)
- Enables game history and analytics
- Different access patterns than user data

**Key queries**:

- Find unprocessed final games (for dividend cron)
- Get team's game history
- Get upcoming games by sport
- Get games won by a team

**Important**: The `dividendProcessed` flag ensures dividends are only paid once per game.

---

## Data Flow Examples

### Buying Stock

1. Validate user has sufficient balance (query `users`)
2. Create/update holding in `holdings` collection
   - If new: insert document
   - If exists: update quantity + recalculate average cost
3. Deduct from user balance in `users` collection
4. Create transaction record in `transactions` collection
5. All in a **MongoDB transaction** for atomicity

### Selling Stock

1. Validate user has sufficient shares (query `holdings`)
2. Update/delete holding in `holdings` collection
   - If partial sell: update quantity
   - If sell all: delete document
3. Add revenue to user balance in `users` collection
4. Create transaction record in `transactions` collection
5. All in a **MongoDB transaction** for atomicity

### Viewing Portfolio

1. Get user balance from `users` collection
2. Get all holdings from `holdings` collection
3. Calculate total portfolio value (cash + holdings)
4. Display current positions with real-time prices

### Viewing Charts

1. Query `portfolio_history` for last 30 days
2. Display time-series chart of portfolio value
3. Optionally: aggregate `transactions` for custom date ranges

### Processing Dividends (Cron Job)

1. Cron job triggers after games complete (e.g., every 30 minutes)
2. Query `games` collection for final games where `dividendProcessed = false`
3. For each game with a winner:
   - Find all `holdings` for the winning team
   - Calculate dividend for each holder: `quantity × dividendAmount`
   - Start MongoDB transaction (ACID):
     - Update each user's `balance` (credit dividend)
     - Create `DIVIDEND` transaction record
     - Mark game as `dividendProcessed = true`
   - Log recipients count and total paid
4. If game is a tie: mark as processed with 0 recipients

**Key features**:

- Idempotent: `dividendProcessed` flag prevents double-payment
- Atomic: All dividend payments in one transaction per game
- Auditable: Every dividend creates a transaction record

---

## Design Decisions & Trade-offs

### Why NOT embed everything in User document?

**Embedding approach** (single User collection):

```typescript
{
  clerkId: "user_123",
  balance: 10000,
  holdings: [
    { playerId: "player_1", quantity: 10, ... },
    { playerId: "player_2", quantity: 5, ... }
  ],
  transactions: [
    { type: "BUY", playerId: "player_1", ... },
    { type: "SELL", playerId: "player_2", ... }
  ]
}
```

**Problems**:

1. **Document size limits**: MongoDB documents max out at 16MB
2. **Unbounded growth**: Transaction array grows forever
3. **Update conflicts**: Multiple simultaneous trades = write conflicts
4. **Query inefficiency**: To get transactions, must load entire user doc
5. **Index limitations**: Can't efficiently index nested array fields
6. **Memory usage**: Reading user always loads ALL data

### Why separate Holdings from Transactions?

- **Holdings** = current state (what you own NOW)
- **Transactions** = historical events (what happened)

**Different access patterns**:

- Holdings: "show me what I own" (read frequently)
- Transactions: "show me my history" (read occasionally, paginated)

**Different update patterns**:

- Holdings: updated on every trade
- Transactions: append-only, never updated

**Different growth rates**:

- Holdings: bounded (max = number of players in market)
- Transactions: unbounded (grows with every trade)

### Why Portfolio History snapshots?

**Alternative**: Calculate historical values on-the-fly from transactions

**Problems with on-the-fly calculation**:

- Expensive aggregation queries (millions of transactions)
- Need historical price data for every player
- Slow chart rendering
- Complex queries prone to errors

**Benefits of snapshots**:

- Pre-calculated, instant chart rendering
- Can delete old data (retention policy)
- Simple time-series queries
- Easier to add metrics later

---

## Indexing Strategy

Indexes are defined in each Mongoose schema and created automatically.

**Key indexes**:

**Users** (`src/lib/db/models/User.ts`):

- `clerkId` (unique) - primary lookup
- `email` (unique) - auth

**Holdings** (`src/lib/db/models/Holding.ts`):

- `userId` - get all holdings for user
- `userId + teamId` (unique) - prevent duplicate positions
- `teamId` - market analytics
- `sport` - filter by sport

**Transactions** (`src/lib/db/models/Transaction.ts`):

- `userId + createdAt` (descending) - user history (paginated)
- `teamId + createdAt` - team transaction history
- `type + createdAt` - analytics by transaction type
- `status` - filter pending/failed transactions

**Portfolio History** (`src/lib/db/models/PortfolioHistory.ts`):

- `userId + snapshotAt` (descending) - chart data
- `snapshotAt` - cleanup old snapshots

**Games** (`src/lib/db/models/Game.ts`):

- `status + dividendProcessed` - find unprocessed final games
- `homeTeamId + gameDate` (descending) - home team schedule
- `awayTeamId + gameDate` (descending) - away team schedule
- `winnerTeamId + dividendProcessed` - winning team analytics
- `gameDate` (descending) - recent games
- `sport` - filter by sport

---

## MongoDB Transactions (ACID)

For operations that modify multiple collections (e.g., buying stock), we use **Mongoose sessions with MongoDB multi-document transactions**:

```typescript
import mongoose from 'mongoose'

const session = await mongoose.startSession()
try {
  await session.withTransaction(async () => {
    // All operations within this block use .session(session)
    await UserModel.updateOne({ clerkId }, { $set: { balance } }).session(session)
    await HoldingModel.create([{ ... }], { session })
    await TransactionModel.create([{ ... }], { session })
  })
} finally {
  await session.endSession()
}
```

**Important**: All Mongoose operations must include `.session(session)` or `{ session }` to participate in the transaction.

**Benefits**:

- Atomicity: All-or-nothing updates
- Consistency: Balance always matches transaction log
- No partial states

**Limitations**:

- Requires MongoDB replica set (not standalone)
- Slight performance overhead

---

## Schema Validation

All schemas use **Mongoose Schema** with built-in validation:

- `UserSchema` (`src/lib/db/models/User.ts`) - user documents
- `HoldingSchema` (`src/lib/db/models/Holding.ts`) - holding documents
- `TransactionSchema` (`src/lib/db/models/Transaction.ts`) - transaction documents
- `PortfolioSnapshotSchema` (`src/lib/db/models/PortfolioHistory.ts`) - snapshot documents

**Mongoose features used**:

- Type validation (String, Number, Date, ObjectId)
- Required fields
- Unique constraints
- Enums for restricted values
- Min/max validators
- Timestamps (automatic `createdAt` and `updatedAt`)
- InferSchemaType for TypeScript types

---

## Additional Collections (Future)

**Already implemented**:

- **Teams Collection** (`src/lib/db/models/Team.ts`) - team details, sport, colors

**Consider adding** as the app grows:

**Watchlists Collection**:

- User's saved teams
- Price alerts and notifications

**Leaderboard Collection**:

- Pre-calculated user rankings by portfolio value
- Daily/weekly/all-time leaderboards
- Updated periodically via cron

**Markets Collection**:

- Trading hours (market open/close times)
- Sport-specific settings
- Maintenance mode flags

---

## Performance Tips

1. **Use projection**: Don't fetch fields you don't need

   ```typescript
   .find({ userId }, { projection: { playerName: 1, quantity: 1 } })
   ```

2. **Use pagination**: Limit + skip for large result sets

   ```typescript
   .find().limit(50).skip(page * 50)
   ```

3. **Use aggregation pipelines**: For complex analytics

   ```typescript
   .aggregate([
     { $match: { userId } },
     { $group: { _id: "$sport", total: { $sum: "$currentValue" } } }
   ])
   ```

4. **Cache frequently accessed data**: User balance, current holdings

5. **Batch updates**: Update multiple holdings in one operation
   ```typescript
   .updateMany({ playerId }, { $set: { currentPrice: newPrice } })
   ```

---

## Questions?

This architecture is designed for:

- ✅ High transaction volume
- ✅ Fast queries (indexed)
- ✅ Data integrity (ACID transactions)
- ✅ Scalability (separate collections)
- ✅ Audit trails (append-only transactions)

Trade-offs made:

- ⚠️ More collections to manage (vs single User doc)
- ⚠️ Requires MongoDB replica set for transactions
- ⚠️ Some data duplication (playerName in multiple collections)

This is a production-ready architecture for a stock trading platform.
