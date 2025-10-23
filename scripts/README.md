# Scripts

This directory contains utility scripts for database management and testing.

## generate-mock-users.ts

Generates mock users with realistic trading history, holdings, and portfolio snapshots for development and testing purposes.

### Features

- ✅ Creates 100 fully realistic mock users (configurable)
- ✅ Generates holdings (3-10 random team positions per user)
- ✅ Complete transaction history including:
  - Initial deposits
  - Buy orders spread across time
  - Sell orders (30% of users)
  - Dividend payments
- ✅ Daily portfolio snapshots for up to 45 days (configurable)
- ✅ Realistic data:
  - Historical price fluctuations (±15%)
  - Varied trading strategies (conservative, moderate, aggressive)
  - Balance tracking with each transaction
  - Portfolio diversity

### Usage

```bash
# Generate 100 users with 45 days of history (default)
npx tsx --env-file=.env.local scripts/generate-mock-users.ts

# Generate 10 users with 30 days of history (for quick testing)
npx tsx --env-file=.env.local scripts/generate-mock-users.ts --users 10 --days 30

# Dry run to see what would be created without writing to database
npx tsx --env-file=.env.local scripts/generate-mock-users.ts --dry-run

# Clean existing mock users and generate new ones
npx tsx --env-file=.env.local scripts/generate-mock-users.ts --clean

# DELETE all mock users and their data (cleanup)
npx tsx --env-file=.env.local scripts/generate-mock-users.ts --delete

# Add 15 more days of trading activity to existing mock users
npx tsx --env-file=.env.local scripts/generate-mock-users.ts --extend --days 15

# Combine options
npx tsx --env-file=.env.local scripts/generate-mock-users.ts --users 50 --days 30 --clean
```

### Options

| Option             | Description                                            | Default |
| ------------------ | ------------------------------------------------------ | ------- |
| `--users <number>` | Number of users to generate                            | 100     |
| `--days <number>`  | Days of historical data to generate (or extend)        | 45      |
| `--clean`          | Delete existing mock users before generating new ones  | false   |
| `--delete`         | Delete all mock users and their data, then exit        | false   |
| `--extend`         | Add more trading data to existing mock users           | false   |
| `--dry-run`        | Show what would be created without writing to database | false   |

### Requirements

- MongoDB connection (MONGODB_URI in .env.local)
- Teams data must be seeded in the database first
- Team prices must be available

### Mock User Details

Generated mock users have:

**User Profile:**

- Unique username (e.g., ChiefsFan2024, GridironGuru42)
- Test email (mockuser1@sportystocks.test, etc.)
- Fake Clerk ID (mock_user_1, mock_user_2, etc.)
- Random theme preference and notification settings
- Realistic timestamps for last login and last trade

**Trading Activity:**

- 3-10 team holdings per user
- 5-100 shares per holding
- Transactions spread across the historical period
- Realistic balance progression
- Some users have sold positions
- Dividend payments for winning teams

**Portfolio Tracking:**

- Daily snapshots showing portfolio value over time
- Cash balance + holdings value
- Gain/loss metrics
- Breakdown by team

### Output

The script provides detailed progress updates and a summary:

```
🚀 Mock User Generator
Configuration: { numUsers: 100, numDays: 45, ... }

📊 Connecting to MongoDB...
✅ Connected to MongoDB

📥 Fetching teams and prices...
✅ Found 32 teams

📝 Processing users 1-10...
  ✅ Batch 1 complete
...

============================================================
📊 SUMMARY
============================================================
Users created:              100
Holdings created:           650
Transactions created:       1,250
Portfolio snapshots:        4,600
Average portfolio value:    $10,523.45
Min portfolio value:        $7,892.10
Max portfolio value:        $24,156.78

✅ Mock user generation complete!
```

### Safety Features

- **Unique identifiers**: Mock users use `mock_user_` prefix for Clerk IDs
- **Clean mode**: Safely removes only mock users (won't affect real users)
- **Dry run**: Test the script without modifying the database
- **Batch processing**: Generates users in batches of 10 for progress visibility
- **Error handling**: Rolls back on errors to maintain data integrity

### Deleting Mock Users

To remove all mock users and their data (useful for cleanup):

```bash
# Delete all mock users
npx tsx --env-file=.env.local scripts/generate-mock-users.ts --delete

# Dry run to see what would be deleted
npx tsx --env-file=.env.local scripts/generate-mock-users.ts --delete --dry-run
```

This will remove:

- All user documents with `clerkId` starting with `mock_user_`
- All holdings associated with those users
- All transactions associated with those users
- All portfolio snapshots associated with those users

### Extending Existing Mock Users

To add more trading activity to existing mock users without creating new ones:

```bash
# Add 15 more days of trading data to all existing mock users
npx tsx --env-file=.env.local scripts/generate-mock-users.ts --extend --days 15

# Add 30 days of data (dry run)
npx tsx --env-file=.env.local scripts/generate-mock-users.ts --extend --days 30 --dry-run
```

The extend feature:

- Finds all existing mock users in the database
- Generates additional buy/sell transactions for their existing holdings
- Adds random dividend payments
- Creates daily portfolio snapshots for the extended period
- Maintains realistic trading patterns and price fluctuations

This is useful when you want to simulate more market activity over time without regenerating all users from scratch.

### Typical Workflow

Here's a common workflow for using mock users during development:

```bash
# 1. Generate initial test data (5 users for quick testing)
npx tsx --env-file=.env.local scripts/generate-mock-users.ts --users 5 --days 30

# 2. Test your features with the mock data...

# 3. Add 10 more days of trading activity to simulate market changes
npx tsx --env-file=.env.local scripts/generate-mock-users.ts --extend --days 10

# 4. When done testing, clean up
npx tsx --env-file=.env.local scripts/generate-mock-users.ts --delete

# 5. For production-like testing, generate full dataset
npx tsx --env-file=.env.local scripts/generate-mock-users.ts --users 100 --days 45
```

### Notes

- Mock users are identified by Clerk IDs starting with `mock_user_`
- Transaction dates are backdated to create realistic historical data
- Portfolio snapshots are calculated at historical prices with random fluctuations
- The script respects existing data - use `--clean` to start fresh
- Processing 100 users takes approximately 10-30 seconds depending on hardware
- The `--extend` feature adds data going backwards in time from today, creating additional historical snapshots

### Troubleshooting

**Error: MONGODB_URI environment variable is not defined**

- Ensure your `.env.local` file contains a valid MONGODB_URI
- Make sure you're using the `--env-file=.env.local` flag with tsx

**Error: No teams found in database**

- You must seed teams data before running this script
- Run the team seeding process first

**Duplicate key errors**

- Use the `--clean` flag to remove existing mock users before generating new ones
- Or change the starting user index in the script
