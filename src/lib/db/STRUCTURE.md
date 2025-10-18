# Database Structure Overview

```
┌─────────────────────────────────────────────────────────────────┐
│                    SPORTS STOCK MARKET DATABASE                  │
└─────────────────────────────────────────────────────────────────┘

┌──────────────────┐
│  USERS           │  Small, frequently accessed
├──────────────────┤
│ _id              │
│ clerkId (unique) │  ← Primary identifier
│ email (unique)   │
│ username         │
│ balance          │  ← Current cash
│ settings         │
│ createdAt        │
│ updatedAt        │
└──────────────────┘
        ↓
        │ One user has many...
        │
        ├─────────────────────────────────────────────────────┐
        ↓                                                       ↓
┌──────────────────┐                                  ┌──────────────────┐
│  HOLDINGS        │  Current positions only          │  TRANSACTIONS    │  Append-only history
├──────────────────┤                                  ├──────────────────┤
│ _id              │                                  │ _id              │
│ userId           │  ← clerkId                       │ userId           │  ← clerkId
│ teamId           │  → Team._id                      │ type             │  BUY/SELL/DEPOSIT...
│ teamName         │                                  │ teamId           │  → Team._id (optional)
│ sport            │  NFL/NBA/MLB...                  │ teamName         │
│ quantity         │  # shares owned                  │ quantity         │
│ averageCost      │  Average buy price               │ pricePerShare    │
│ currentPrice     │  Latest market price             │ amount           │  +/- money change
│ totalCost        │  quantity * averageCost          │ balanceAfter     │  Balance snapshot
│ currentValue     │  quantity * currentPrice         │ fee              │
│ unrealizedGainLoss│ Profit/loss                     │ status           │  COMPLETED/PENDING...
│ unrealizedGainLossPercent│                          │ description      │
│ firstPurchasedAt │                                  │ createdAt        │  When it happened
│ lastUpdatedAt    │                                  └──────────────────┘
└──────────────────┘
        │
        │ Periodic snapshots of...
        ↓
┌──────────────────┐
│ PORTFOLIO_HISTORY│  Time-series for charts
├──────────────────┤
│ _id              │
│ userId           │  ← clerkId
│ totalValue       │  Total portfolio worth
│ cashBalance      │  Cash at snapshot time
│ holdingsValue    │  Total stock value
│ totalGainLoss    │  Overall profit/loss
│ totalGainLossPercent│
│ breakdown[]      │  Per-team breakdown
│  ├─ teamId       │
│  ├─ teamName     │
│  ├─ value        │
│  └─ gainLoss     │
│ snapshotAt       │  Timestamp
└──────────────────┘


┌──────────────────┐
│  TEAMS           │  Already implemented
├──────────────────┤
│ _id              │
│ full_name        │
│ city             │
│ team_name        │
│ team_abbreviation│
│ sport            │  NFL/NBA/MLB...
│ color            │
└──────────────────┘
        ↑
        │ Referenced by...
        │
┌──────────────────┐
│  GAMES           │  Game results & dividend tracking
├──────────────────┤
│ _id              │
│ sport            │  NFL/NBA/MLB...
│ gameDate         │
│ homeTeamId       │  → Team._id
│ homeTeamName     │
│ homeScore        │
│ awayTeamId       │  → Team._id
│ awayTeamName     │
│ awayScore        │
│ winnerTeamId     │  → Team._id (null if tie)
│ status           │  SCHEDULED/IN_PROGRESS/FINAL
│ dividendAmount   │  $ per share (e.g., 0.50)
│ dividendProcessed│  Prevents double-payment
│ dividendProcessedAt│
│ dividendRecipients│ # users who got paid
│ dividendTotalPaid│  Total $ distributed
│ externalGameId   │  API reference
│ createdAt        │
│ updatedAt        │
└──────────────────┘
```

## Data Flow: Buying Stock

```
1. User clicks "Buy 10 shares of Chiefs"
   ↓
2. Server Action validates:
   - User has enough balance
   - Valid team ID
   - Positive quantity
   ↓
3. Start Mongoose Session (ACID Transaction)
   ↓
4. Check USERS.balance >= cost
   ↓
5. Update/Create HOLDING:
   - If exists: recalculate averageCost
   - If new: create holding
   ↓
6. Update USERS.balance -= cost
   ↓
7. Create TRANSACTION record:
   - type: "BUY"
   - amount: -cost (negative)
   - balanceAfter: new balance
   ↓
8. Commit Transaction
   ↓
9. Return success to user
```

## Data Flow: Selling Stock

```
1. User clicks "Sell 5 shares of Chiefs"
   ↓
2. Server Action validates:
   - User owns enough shares
   - Valid quantity
   ↓
3. Start Mongoose Session (ACID Transaction)
   ↓
4. Check HOLDINGS.quantity >= quantity
   ↓
5. Update/Delete HOLDING:
   - If selling all: delete holding
   - If partial: update quantity
   ↓
6. Update USERS.balance += revenue
   ↓
7. Create TRANSACTION record:
   - type: "SELL"
   - amount: +revenue (positive)
   - balanceAfter: new balance
   ↓
8. Commit Transaction
   ↓
9. Return success to user
```

## Data Flow: Portfolio Chart

```
1. Cron job runs daily at midnight
   ↓
2. For each user:
   - Get current USERS.balance
   - Get all HOLDINGS
   - Calculate total value
   ↓
3. Create PORTFOLIO_HISTORY snapshot:
   - totalValue
   - cashBalance
   - holdingsValue
   - gainLoss metrics
   - breakdown by team
   ↓
4. When user views portfolio:
   - Query PORTFOLIO_HISTORY for last 30 days
   - Render chart from snapshots
```

## Data Flow: Dividend Processing

```
1. Game finishes → External API updates game result
   ↓
2. Cron job triggers (e.g., every 30 minutes)
   - URL: /api/cron/process-dividends
   - Secured with CRON_SECRET
   ↓
3. Query GAMES where:
   - status = "FINAL"
   - dividendProcessed = false
   ↓
4. For each unprocessed game:
   ↓
   4a. Check if there's a winner (skip if tie)
   ↓
   4b. Find all HOLDINGS where teamId = winnerTeamId
   ↓
   4c. Start Mongoose Session (ACID Transaction)
      ↓
      For each holder:
        - Calculate: dividend = quantity × dividendAmount
        - Update USERS.balance += dividend
        - Create TRANSACTION record:
          * type: "DIVIDEND"
          * amount: +dividend
          * balanceAfter: new balance
      ↓
      Mark GAME.dividendProcessed = true
      Save recipients count and total paid
      ↓
   4d. Commit Transaction
   ↓
5. Log results:
   - Games processed
   - Recipients paid
   - Total $ distributed
   ↓
6. Users see dividend in:
   - Updated balance
   - Transaction history
   - Notifications (future feature)
```

**Key Features**:

- **Idempotent**: Each game only processes once (`dividendProcessed` flag)
- **Atomic**: All payments for a game in single transaction
- **Auditable**: Every dividend creates a transaction record
- **Tie-safe**: No dividends paid if no winner

## Query Patterns

**Get user's portfolio**:

```typescript
const user = await UserModel.findOne({ clerkId })
const holdings = await HoldingModel.find({ userId: clerkId })
const totalValue = user.balance + sum(holdings.map((h) => h.currentValue))
```

**Get transaction history** (paginated):

```typescript
const transactions = await TransactionModel.find({ userId: clerkId })
  .sort({ createdAt: -1 })
  .limit(50)
  .skip(page * 50)
```

**Get portfolio chart data**:

```typescript
const snapshots = await PortfolioHistoryModel.find({
  userId: clerkId,
  snapshotAt: { $gte: thirtyDaysAgo },
}).sort({ snapshotAt: 1 })
```

**Update all holdings when team price changes**:

```typescript
const holdings = await HoldingModel.find({ teamId })
for (const holding of holdings) {
  holding.currentPrice = newPrice
  holding.currentValue = holding.quantity * newPrice
  holding.unrealizedGainLoss = holding.currentValue - holding.totalCost
  await holding.save()
}
```

**Get games awaiting dividend processing**:

```typescript
const games = await GameModel.find({
  status: 'FINAL',
  dividendProcessed: false,
})
```

**Get user's dividend history**:

```typescript
const dividends = await TransactionModel.find({
  userId: clerkId,
  type: 'DIVIDEND',
})
  .sort({ createdAt: -1 })
  .limit(50)
```

**Get team's win/dividend stats**:

```typescript
const games = await GameModel.find({
  winnerTeamId: teamId,
  dividendProcessed: true,
})
const totalDividends = games.reduce((sum, g) => sum + g.dividendTotalPaid, 0)
```

## Key Design Decisions

### ✅ Separate Holdings from Transactions

- **Holdings** = current state (fast lookups)
- **Transactions** = complete history (audit trail)

### ✅ Denormalize teamName

- Stored in Holdings and Transactions
- Avoids joins for display
- Team name rarely changes

### ✅ Store calculated fields

- `totalCost`, `currentValue`, `unrealizedGainLoss` in Holdings
- Faster reads, updated on every write
- Trade-off: slight storage overhead

### ✅ Time-series snapshots

- Pre-calculated for fast charts
- Can delete old data (retention policy)
- Alternative: calculate on-the-fly (too slow)

### ✅ Append-only transactions

- Never update or delete
- Essential for audit trail
- Can reconstruct entire history

## Performance Characteristics

| Operation                    | Time Complexity | Notes                             |
| ---------------------------- | --------------- | --------------------------------- |
| Get user balance             | O(1)            | Single document lookup            |
| Get all holdings             | O(n)            | n = holdings count (usually < 50) |
| Get transactions             | O(log n)        | Indexed query + pagination        |
| Buy/Sell stock               | O(1)            | Single holding + transaction      |
| Portfolio chart              | O(n)            | n = days (usually 30-90)          |
| Update team price            | O(m)            | m = users holding that team       |
| Process dividends (per game) | O(h)            | h = holders of winning team       |
| Find unprocessed games       | O(log n)        | Indexed query                     |

## Storage Estimates

For **10,000 users** with **average activity** (NFL season):

| Collection        | Documents | Size per doc | Total Size  |
| ----------------- | --------- | ------------ | ----------- |
| Users             | 10,000    | ~500 bytes   | ~5 MB       |
| Holdings          | 100,000   | ~300 bytes   | ~30 MB      |
| Transactions      | 1,000,000 | ~250 bytes   | ~250 MB     |
| Portfolio History | 3,650,000 | ~400 bytes   | ~1.5 GB     |
| Games             | 272       | ~350 bytes   | ~100 KB     |
| **TOTAL**         |           |              | **~1.8 GB** |

Assumptions:

- 10 holdings per user on average
- 100 transactions per user lifetime (including ~10 dividends)
- 1 daily snapshot per user for 1 year
- 272 NFL games per season (32 teams × 17 games ÷ 2)

With indexes: **~2.5 GB total**

**Note**: Games collection is negligible in size. For multi-sport (NFL + NBA + MLB), expect ~3,500 games/year, still only ~1.2 MB.
