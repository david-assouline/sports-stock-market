# Dividend System Guide

## Overview

The dividend system rewards users who hold shares in winning teams. When a team wins a game, all shareholders receive a dividend payment based on the number of shares they own.

## How It Works

### 1. Game Results

Games are tracked in the `games` collection with the following states:

- **SCHEDULED**: Game hasn't started yet
- **IN_PROGRESS**: Game is currently being played
- **FINAL**: Game has finished (triggers dividend processing)
- **CANCELLED**: Game was cancelled

### 2. Dividend Calculation

When a game finishes with a winner:

```
Dividend per user = (shares owned) × (dividendAmount per share)
```

Default dividend amount: **$0.50 per share**

**Example**:

- User owns 100 shares of the Kansas City Chiefs
- Chiefs win a game
- User receives: 100 × $0.50 = **$50.00** dividend

### 3. Payment Process

Dividends are processed automatically via cron job:

1. Cron job runs every 30 minutes (configurable)
2. Finds all games with `status: FINAL` and `dividendProcessed: false`
3. For each game with a winner:
   - Finds all users holding winning team shares
   - Credits dividend to each user's balance
   - Creates DIVIDEND transaction record
   - Marks game as processed

### 4. Special Cases

**Tie Games**: No dividends paid (both teams get 0)

**No Shareholders**: Game marked as processed with 0 recipients

**User Sells Before Payment**: Only users holding shares when dividend processes get paid

---

## Database Schema

### Game Model

```typescript
{
  _id: ObjectId,
  sport: 'NFL',
  gameDate: Date,

  homeTeamId: ObjectId,
  homeTeamName: 'Kansas City Chiefs',
  homeScore: 24,

  awayTeamId: ObjectId,
  awayTeamName: 'Denver Broncos',
  awayScore: 10,

  winnerTeamId: ObjectId,  // homeTeamId (Chiefs won)
  status: 'FINAL',

  // Dividend configuration
  dividendAmount: 0.50,           // $0.50 per share
  dividendProcessed: true,        // Prevents double-payment
  dividendProcessedAt: Date,
  dividendRecipients: 47,         // 47 users got paid
  dividendTotalPaid: 2350.00,     // $2,350 total distributed

  externalGameId: 'espn_12345'    // External API reference
}
```

### Transaction Record

When a dividend is paid, a transaction is created:

```typescript
{
  userId: 'user_123',
  type: 'DIVIDEND',
  teamId: ObjectId('chiefs_id'),
  teamName: 'Kansas City Chiefs',
  quantity: 100,                  // Shares owned
  pricePerShare: 0.50,            // Dividend per share
  amount: 50.00,                  // Total dividend (positive)
  balanceAfter: 10050.00,         // New balance
  description: 'Dividend: Kansas City Chiefs vs Denver Broncos (24-10)',
  status: 'COMPLETED',
  createdAt: Date
}
```

---

## API Reference

### Functions (`src/lib/db/dividend.ts`)

#### Game Management

**`createGame(gameData)`**

```typescript
const gameId = await createGame({
  sport: 'NFL',
  gameDate: new Date('2025-10-18T20:00:00Z'),
  homeTeamId: '507f1f77bcf86cd799439011',
  homeTeamName: 'Kansas City Chiefs',
  awayTeamId: '507f191e810c19729de860ea',
  awayTeamName: 'Denver Broncos',
  externalGameId: 'espn_12345',
  dividendAmount: 0.5, // Optional, defaults to 0.50
})
```

**`updateGameResult(gameId, homeScore, awayScore, status)`**

```typescript
const result = await updateGameResult(
  gameId,
  24, // Home score
  10, // Away score
  'FINAL'
)
// Returns: { winnerTeamId: '507f1f77bcf86cd799439011' }
```

**`updateGameResultByExternalId(externalGameId, homeScore, awayScore, status)`**

```typescript
// Update game by external API ID
await updateGameResultByExternalId('espn_12345', 24, 10, 'FINAL')
```

#### Dividend Processing

**`processDividends(gameId)`**

```typescript
// Process dividends for a single game
const result = await processDividends(gameId)
// Returns: { success: true, recipients: 47, totalPaid: 2350 }
```

**`processAllPendingDividends()`**

```typescript
// Process all unprocessed final games (called by cron)
const result = await processAllPendingDividends()
// Returns: {
//   success: true,
//   processed: 5,
//   errors: 0,
//   results: [...]
// }
```

#### Dividend Queries

**`getUserDividends(userId, limit?, skip?)`**

```typescript
// Get user's dividend history
const dividends = await getUserDividends('user_123', 50, 0)
```

**`getUserTotalDividends(userId)`**

```typescript
// Get total dividends earned
const stats = await getUserTotalDividends('user_123')
// Returns: { totalDividends: 450.00, count: 9 }
```

**`getTeamDividendStats(teamId)`**

```typescript
// Get team's dividend statistics
const stats = await getTeamDividendStats(teamId)
// Returns: {
//   totalGamesWon: 12,
//   totalDividendsPaid: 28500.00,
//   totalRecipients: 570,
//   averageDividendPerGame: 2375.00
// }
```

---

## Cron Job Setup

### Endpoint

**URL**: `/api/cron/process-dividends`
**Method**: GET
**Auth**: Bearer token (CRON_SECRET)

### Vercel Cron Configuration

Add to `vercel.json`:

```json
{
  "crons": [
    {
      "path": "/api/cron/process-dividends",
      "schedule": "*/30 * * * *"
    }
  ]
}
```

This runs every 30 minutes.

### Environment Variables

Add to `.env.local`:

```bash
CRON_SECRET=your-secret-here-use-long-random-string
```

### Manual Trigger (Development)

```bash
curl -X GET http://localhost:3000/api/cron/process-dividends \
  -H "Authorization: Bearer your-cron-secret"
```

### Response

```json
{
  "success": true,
  "message": "Processed 3 games",
  "processed": 3,
  "errors": 0,
  "details": [
    {
      "gameId": "671234567890abcdef123456",
      "success": true,
      "recipients": 47,
      "totalPaid": 2350.0
    },
    {
      "gameId": "671234567890abcdef123457",
      "success": true,
      "recipients": 0,
      "totalPaid": 0,
      "reason": "tie"
    }
  ],
  "duration": "234ms",
  "timestamp": "2025-10-18T20:30:00.000Z"
}
```

---

## Configuration Options

### Dividend Amount Strategies

#### Option 1: Fixed Amount (Current Implementation)

```typescript
const GameSchema = new Schema({
  dividendAmount: { type: Number, default: 0.5 },
})
```

Every game pays $0.50 per share.

#### Option 2: Variable by Game Type

```typescript
const GameSchema = new Schema({
  gameType: {
    type: String,
    enum: ['REGULAR', 'PLAYOFF', 'CHAMPIONSHIP'],
  },
  dividendMultiplier: { type: Number, default: 1.0 },
})

// In processDividends():
const baseDividend = 0.5
const dividend = holding.quantity * baseDividend * game.dividendMultiplier

// Regular season: 1.0x = $0.50
// Playoffs: 2.0x = $1.00
// Championship: 5.0x = $2.50
```

#### Option 3: Percentage of Share Price

```typescript
// In processDividends():
const dividendRate = 0.01 // 1% of share value
const dividendAmount = holding.quantity * holding.currentPrice * dividendRate
```

#### Option 4: Score-Based Bonus

```typescript
// Bigger wins = bigger dividends
const scoreMargin = Math.abs(game.homeScore - game.awayScore)
const bonus = Math.min(scoreMargin * 0.1, 2.0) // Up to $2 bonus
const dividendAmount = holding.quantity * (0.5 + bonus)

// Examples:
// Win by 3: $0.50 + $0.30 = $0.80 per share
// Win by 14: $0.50 + $1.40 = $1.90 per share
// Win by 21+: $0.50 + $2.00 = $2.50 per share (capped)
```

---

## Integration Examples

### Server Action: Get User Dividend Summary

```typescript
'use server'

import { auth } from '@clerk/nextjs/server'
import { getUserDividends, getUserTotalDividends } from '@/lib/db/dividend'

export async function getDividendSummary() {
  const { userId } = await auth()
  if (!userId) throw new Error('Unauthorized')

  const [recentDividends, totalStats] = await Promise.all([
    getUserDividends(userId, 10),
    getUserTotalDividends(userId),
  ])

  return {
    totalEarned: totalStats.totalDividends,
    dividendCount: totalStats.count,
    recent: recentDividends,
  }
}
```

### Display in UI

```tsx
import { getDividendSummary } from '@/app/actions/dividends'

export default async function DividendPage() {
  const summary = await getDividendSummary()

  return (
    <div>
      <h1>Your Dividends</h1>
      <p>Total Earned: ${summary.totalEarned.toFixed(2)}</p>
      <p>Payments Received: {summary.dividendCount}</p>

      <h2>Recent Dividends</h2>
      {summary.recent.map((dividend) => (
        <div key={dividend._id}>
          <p>
            {dividend.teamName} - ${dividend.amount.toFixed(2)}
          </p>
          <p>{dividend.description}</p>
          <small>{new Date(dividend.createdAt).toLocaleString()}</small>
        </div>
      ))}
    </div>
  )
}
```

---

## Testing

### Create Test Game

```typescript
const gameId = await createGame({
  sport: 'NFL',
  gameDate: new Date(),
  homeTeamId: 'chiefs_id',
  homeTeamName: 'Kansas City Chiefs',
  awayTeamId: 'broncos_id',
  awayTeamName: 'Denver Broncos',
  dividendAmount: 0.5,
})
```

### Update Result

```typescript
await updateGameResult(gameId, 24, 10, 'FINAL')
```

### Process Dividends

```typescript
const result = await processDividends(gameId)
console.log(result)
// { success: true, recipients: 5, totalPaid: 250 }
```

### Verify User Balance

```typescript
const user = await getUserByClerkId('user_123')
console.log(user.balance) // Should be increased by dividend amount
```

### Check Transaction History

```typescript
const transactions = await getUserTransactions('user_123', 50)
const dividendTx = transactions.find((t) => t.type === 'DIVIDEND')
console.log(dividendTx)
```

---

## Troubleshooting

### Issue: Dividends Not Processing

**Check**:

1. Game status is FINAL: `game.status === 'FINAL'`
2. Game not already processed: `game.dividendProcessed === false`
3. Game has a winner: `game.winnerTeamId !== null`
4. Cron job is running (check Vercel logs)

### Issue: Double Payment

This should be **impossible** due to:

- `dividendProcessed` flag
- Unique index on flag + status
- Atomic transaction updates

If it happens, check MongoDB transaction logs.

### Issue: User Didn't Receive Dividend

**Possible causes**:

1. User didn't own shares when dividend processed
2. User sold shares between game end and processing
3. Processing error (check logs)

**Solution**: Query transaction history to verify.

---

## Monitoring

### Key Metrics to Track

1. **Processing Success Rate**

   ```typescript
   successRate = processedGames / totalFinalGames
   ```

2. **Average Recipients per Game**

   ```typescript
   avgRecipients = totalRecipients / processedGames
   ```

3. **Total Dividends Distributed**

   ```typescript
   const total = games.reduce((sum, g) => sum + g.dividendTotalPaid, 0)
   ```

4. **Processing Time**
   - Track duration in cron endpoint
   - Should be < 5 seconds per game

### Logging

The system logs:

- Game processed: `✅ Processed dividends for game {gameId}`
- Recipients: `Recipients: 47`
- Total paid: `Total paid: $2350.00`
- Errors: `Failed to process game {gameId}: {error}`

Check Vercel logs or console for these messages.

---

## Future Enhancements

### 1. Snapshot-Based Dividends

Instead of paying current holders, take a snapshot at game time:

```typescript
const GameSchema = new Schema({
  shareholdersSnapshot: [
    {
      userId: String,
      quantity: Number,
    },
  ],
})

// When game finishes:
const holdings = await HoldingModel.find({ teamId: winnerTeamId })
await GameModel.updateOne(
  { _id: gameId },
  { $set: { shareholdersSnapshot: holdings } }
)
```

**Pros**: Fair (actual game-time holders get paid)
**Cons**: More complex, extra storage

### 2. Dividend Notifications

Send notifications when dividends are paid:

```typescript
await sendNotification(userId, {
  type: 'DIVIDEND_PAID',
  title: 'Dividend Received!',
  message: `You received $${dividend} from ${teamName}'s win!`,
  amount: dividend,
})
```

### 3. Tax Withholding

Deduct percentage for taxes:

```typescript
const taxRate = 0.1 // 10%
const taxAmount = dividendAmount * taxRate
const netDividend = dividendAmount - taxAmount

// Create two transactions:
// 1. Gross dividend
// 2. Tax withheld
```

### 4. Dividend History Page

Create dedicated page showing:

- Total dividends by team
- Monthly dividend income
- Chart of dividend earnings over time
- Upcoming games (potential dividends)

---

## Summary

The dividend system is:

- ✅ **Automated**: Cron job processes games automatically
- ✅ **Idempotent**: Can't pay twice for same game
- ✅ **Atomic**: All payments in single transaction
- ✅ **Auditable**: Every dividend creates transaction record
- ✅ **Configurable**: Dividend amount can be customized
- ✅ **Scalable**: Handles thousands of users efficiently

Default configuration: **$0.50 per share** for every win.
