#!/usr/bin/env tsx

/**
 * Generate Mock Users Script
 *
 * Creates mock users with realistic trading history, holdings, and portfolio snapshots.
 *
 * Usage:
 *   npx tsx --env-file=.env.local scripts/generate-mock-users.ts [options]
 *
 * Options:
 *   --users <number>   Number of users to generate (default: 100)
 *   --days <number>    Days of history to generate (default: 45)
 *   --clean            Delete existing mock users first
 *   --delete           Delete all mock users and their data, then exit
 *   --extend           Add more trading data to existing mock users
 *   --dry-run          Show what would be created without writing to database
 *
 * Examples:
 *   # Generate 100 users with 45 days of history (default)
 *   npx tsx --env-file=.env.local scripts/generate-mock-users.ts
 *
 *   # Generate 10 users with 30 days of history (for testing)
 *   npx tsx --env-file=.env.local scripts/generate-mock-users.ts --users 10 --days 30
 *
 *   # Dry run to see what would be created
 *   npx tsx --env-file=.env.local scripts/generate-mock-users.ts --dry-run
 *
 *   # Clean existing mock users and generate new ones
 *   npx tsx --env-file=.env.local scripts/generate-mock-users.ts --clean
 *
 *   # Delete all mock users (cleanup)
 *   npx tsx --env-file=.env.local scripts/generate-mock-users.ts --delete
 *
 *   # Add 15 more days of trading to existing mock users
 *   npx tsx --env-file=.env.local scripts/generate-mock-users.ts --extend --days 15
 */

// Load environment variables first
import { config as loadDotenv } from 'dotenv'
import { resolve } from 'path'
loadDotenv({ path: resolve(process.cwd(), '.env.local') })

import mongoose from 'mongoose'
import connectDB from '../src/lib/db/mongoose'
import UserModel from '../src/lib/db/models/User'
import HoldingModel from '../src/lib/db/models/Holding'
import TransactionModel from '../src/lib/db/models/Transaction'
import PortfolioHistoryModel from '../src/lib/db/models/PortfolioHistory'
import TeamModel from '../src/lib/db/models/Team'
import TeamPricesModel from '../src/lib/db/models/TeamPrices'

// Configuration
interface Config {
  numUsers: number
  numDays: number
  cleanFirst: boolean
  deleteOnly: boolean
  extendExisting: boolean
  dryRun: boolean
  startingBalance: number
  minHoldings: number
  maxHoldings: number
  minShares: number
  maxShares: number
  priceVariance: number
  sellProbability: number
  dividendPerWin: number
}

const config: Config = {
  numUsers: 100,
  numDays: 45,
  cleanFirst: false,
  deleteOnly: false,
  extendExisting: false,
  dryRun: false,
  startingBalance: 10000,
  minHoldings: 3,
  maxHoldings: 10,
  minShares: 5,
  maxShares: 100,
  priceVariance: 0.15, // ±15% price fluctuation
  sellProbability: 0.3, // 30% chance user has sold shares
  dividendPerWin: 2,
}

// Parse command line arguments
process.argv.forEach((arg, i) => {
  if (arg === '--users' && process.argv[i + 1]) {
    config.numUsers = parseInt(process.argv[i + 1]!)
  } else if (arg === '--days' && process.argv[i + 1]) {
    config.numDays = parseInt(process.argv[i + 1]!)
  } else if (arg === '--clean') {
    config.cleanFirst = true
  } else if (arg === '--delete') {
    config.deleteOnly = true
  } else if (arg === '--extend') {
    config.extendExisting = true
  } else if (arg === '--dry-run') {
    config.dryRun = true
  }
})

console.log('🚀 Mock User Generator')
console.log('Configuration:', config)
console.log('')

// Utility functions
function randomInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min
}

function randomFloat(min: number, max: number): number {
  return Math.random() * (max - min) + min
}

function shuffleArray<T>(array: T[]): T[] {
  const shuffled = [...array]
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    const temp = shuffled[i]
    if (temp !== undefined && shuffled[j] !== undefined) {
      shuffled[i] = shuffled[j]!
      shuffled[j] = temp
    }
  }
  return shuffled
}

function generateUsername(index: number): string {
  const adjectives = [
    'Swift',
    'Bold',
    'Mighty',
    'Golden',
    'Silent',
    'Cosmic',
    'Lunar',
    'Solar',
    'Thunder',
    'Shadow',
    'Crystal',
    'Phoenix',
    'Dragon',
    'Viper',
    'Falcon',
    'Wolf',
    'Tiger',
    'Bear',
    'Hawk',
    'Lion',
    'Storm',
    'Frost',
    'Blaze',
    'Ocean',
    'Mountain',
    'River',
    'Forest',
    'Desert',
    'Arctic',
    'Jungle',
  ]
  const nouns = [
    'Trader',
    'Investor',
    'Player',
    'Bull',
    'Bear',
    'Hunter',
    'Knight',
    'Warrior',
    'Champion',
    'Master',
    'King',
    'Queen',
    'Ace',
    'Pro',
    'Guru',
    'Wizard',
    'Legend',
    'Hero',
    'Titan',
    'Giant',
    'Ranger',
    'Scout',
    'Sniper',
    'Striker',
    'Guardian',
    'Phantom',
    'Maverick',
    'Nomad',
    'Vanguard',
    'Sentinel',
  ]
  const adjective = adjectives[randomInt(0, adjectives.length - 1)] || 'Swift'
  const noun = nouns[randomInt(0, nouns.length - 1)] || 'Trader'
  const number = randomInt(100, 9999)
  return `${adjective}${noun}${number}`
}

function generateEmail(index: number): string {
  return `mockuser${index + 1}@sportystocks.test`
}

function generateClerkId(index: number): string {
  return `mock_user_${index + 1}`
}

function getDateDaysAgo(days: number): Date {
  const date = new Date()
  date.setDate(date.getDate() - days)
  return date
}

function getHistoricalPrice(currentPrice: number, daysAgo: number): number {
  // Simulate price fluctuation over time with some randomness
  const variance = randomFloat(-config.priceVariance, config.priceVariance)
  const timeDecay = (daysAgo / config.numDays) * 0.1 // Slight downward trend for older prices
  return currentPrice * (1 + variance - timeDecay)
}

interface UserData {
  user: any
  holdings: any[]
  transactions: any[]
  portfolioSnapshots: any[]
  portfolioValue: number
}

function generateUserData(
  userIndex: number,
  teams: any[],
  priceMap: Map<string, number>
): UserData {
  const clerkId = generateClerkId(userIndex)
  const username = generateUsername(userIndex)
  const email = generateEmail(userIndex)

  // Determine user's trading strategy
  const strategy = ['conservative', 'moderate', 'aggressive'][randomInt(0, 2)]!
  const numHoldings =
    strategy === 'aggressive'
      ? randomInt(config.maxHoldings - 2, config.maxHoldings)
      : strategy === 'moderate'
        ? randomInt(config.minHoldings + 2, config.maxHoldings - 2)
        : randomInt(config.minHoldings, config.minHoldings + 2)

  // Everyone starts with 10k (this is the deposits field)
  const startingBalance = config.startingBalance

  // Determine target portfolio value range based on distribution
  // 15% poor traders: $4k-$7k (40-70% of starting balance)
  // 70% average traders: $7k-$13k (70-130% of starting balance)
  // 15% skilled traders: $13k-$18k (130-180% of starting balance)
  const rand = Math.random()
  let targetPortfolioMultiplier: number
  let traderSkill: number
  if (rand < 0.15) {
    // Poor traders - target 40-70% of starting balance
    targetPortfolioMultiplier = randomFloat(0.4, 0.7)
    traderSkill = randomFloat(0.5, 0.7)
  } else if (rand < 0.85) {
    // Average traders - target 70-130% of starting balance
    targetPortfolioMultiplier = randomFloat(0.7, 1.3)
    traderSkill = randomFloat(0.7, 1.0)
  } else {
    // Skilled traders - target 130-180% of starting balance
    targetPortfolioMultiplier = randomFloat(1.3, 1.8)
    traderSkill = randomFloat(1.0, 1.3)
  }

  const targetPortfolioValue = startingBalance * targetPortfolioMultiplier

  // Select random teams for this user
  const selectedTeams = shuffleArray(teams).slice(0, numHoldings)

  // Generate transactions over time
  const transactions: any[] = []
  const holdings = new Map<
    string,
    {
      quantity: number
      totalCost: number
      firstPurchasedAt: Date
      lastUpdatedAt: Date
    }
  >()

  let balance = startingBalance
  const now = new Date()

  // Initial deposit transaction
  const depositDate = getDateDaysAgo(config.numDays)
  transactions.push({
    userId: clerkId,
    type: 'DEPOSIT',
    amount: startingBalance,
    balanceAfter: balance,
    description: 'Initial deposit',
    status: 'COMPLETED',
    createdAt: depositDate,
  })

  // Generate buy transactions spread over time
  selectedTeams.forEach((team, index) => {
    const teamId = team._id.toString()
    const currentPrice = priceMap.get(teamId) || 50

    // Stagger purchases over the history period
    const daysAgo =
      Math.floor((config.numDays / numHoldings) * index) + randomInt(0, 5)
    const purchaseDate = getDateDaysAgo(daysAgo)
    let historicalPrice = getHistoricalPrice(currentPrice, daysAgo)

    // Adjust purchase price based on trader skill
    // Poor traders (skill < 0.7) buy at inflated prices (bad timing)
    // Skilled traders (skill > 1.0) buy at good prices (good timing)
    if (traderSkill < 0.7) {
      // Poor trader: buys 5-10% above market
      historicalPrice *= randomFloat(1.05, 1.1)
    } else if (traderSkill > 1.0) {
      // Skilled trader: buys 3-8% below market
      historicalPrice *= randomFloat(0.92, 0.97)
    }

    // Vary share quantity based on trader skill
    // Poor traders buy fewer shares (less capital deployed)
    // Skilled traders buy more shares (more capital deployed)
    let quantity: number
    if (traderSkill < 0.7) {
      quantity = randomInt(
        config.minShares,
        Math.floor(config.maxShares * 0.35)
      ) // 5-35 shares
    } else if (traderSkill > 1.0) {
      quantity = randomInt(
        Math.floor(config.maxShares * 0.3),
        Math.floor(config.maxShares * 0.6)
      ) // 30-60 shares
    } else {
      quantity = randomInt(
        Math.floor(config.maxShares * 0.2),
        Math.floor(config.maxShares * 0.5)
      ) // 20-50 shares
    }

    const totalCost = quantity * historicalPrice

    balance -= totalCost

    transactions.push({
      userId: clerkId,
      type: 'BUY',
      teamId: team._id,
      quantity,
      pricePerShare: historicalPrice,
      amount: -totalCost,
      balanceAfter: balance,
      description: `Bought ${quantity} shares of ${team.full_name}`,
      status: 'COMPLETED',
      createdAt: purchaseDate,
    })

    holdings.set(teamId, {
      quantity,
      totalCost,
      firstPurchasedAt: purchaseDate,
      lastUpdatedAt: purchaseDate,
    })
  })

  // Occasionally add sell transactions
  if (Math.random() < config.sellProbability && holdings.size > 1) {
    const holdingEntries = Array.from(holdings.entries())
    const randomHolding =
      holdingEntries[randomInt(0, holdingEntries.length - 1)]

    if (randomHolding) {
      const [teamId, holding] = randomHolding
      const team = teams.find((t) => t._id.toString() === teamId)

      if (team) {
        const sellQuantity = Math.floor(
          holding.quantity * randomFloat(0.2, 0.5)
        )
        const daysAgo = randomInt(5, 15)
        const sellDate = getDateDaysAgo(daysAgo)
        const currentPrice = priceMap.get(teamId) || 50
        let sellPrice = getHistoricalPrice(currentPrice, daysAgo)

        // Apply trader skill to sell price (inverse of buy logic)
        // Poor traders sell at bad times (lower prices)
        // Skilled traders sell at good times (higher prices)
        if (traderSkill < 0.7) {
          sellPrice *= randomFloat(0.9, 0.95) // Poor trader: sells 5-10% below market
        } else if (traderSkill > 1.0) {
          sellPrice *= randomFloat(1.03, 1.08) // Skilled trader: sells 3-8% above market
        }

        const sellAmount = sellQuantity * sellPrice

        balance += sellAmount

        transactions.push({
          userId: clerkId,
          type: 'SELL',
          teamId: team._id,
          quantity: sellQuantity,
          pricePerShare: sellPrice,
          amount: sellAmount,
          balanceAfter: balance,
          description: `Sold ${sellQuantity} shares of ${team.full_name}`,
          status: 'COMPLETED',
          createdAt: sellDate,
        })

        // Update holding
        holding.quantity -= sellQuantity
        holding.lastUpdatedAt = sellDate
      }
    }
  }

  // Generate some dividend transactions
  const numDividends = randomInt(1, 3)
  for (let i = 0; i < numDividends; i++) {
    const holdingEntries = Array.from(holdings.entries())
    if (holdingEntries.length > 0) {
      const randomHolding =
        holdingEntries[randomInt(0, holdingEntries.length - 1)]

      if (randomHolding) {
        const [teamId, holding] = randomHolding
        const team = teams.find((t) => t._id.toString() === teamId)

        if (team && holding.quantity > 0) {
          const dividendAmount = holding.quantity * config.dividendPerWin
          const daysAgo = randomInt(1, config.numDays - 5)
          const dividendDate = getDateDaysAgo(daysAgo)

          balance += dividendAmount

          transactions.push({
            userId: clerkId,
            type: 'DIVIDEND',
            teamId: team._id,
            quantity: holding.quantity,
            amount: dividendAmount,
            balanceAfter: balance,
            description: `Dividend from ${team.full_name} win`,
            status: 'COMPLETED',
            createdAt: dividendDate,
          })
        }
      }
    }
  }

  // Sort transactions by date
  transactions.sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime())

  // Recalculate final balance based on sorted transactions
  let finalBalance = startingBalance
  transactions.forEach((tx) => {
    finalBalance += tx.amount
    tx.balanceAfter = finalBalance
  })

  // Create holdings documents
  const holdingsData: any[] = []
  holdings.forEach((holding, teamId) => {
    if (holding.quantity > 0) {
      const team = teams.find((t) => t._id.toString() === teamId)
      if (team) {
        holdingsData.push({
          userId: clerkId,
          teamId: team._id,
          sport: 'NFL',
          quantity: holding.quantity,
          averageCost: holding.totalCost / holding.quantity,
          totalCost: holding.totalCost,
          firstPurchasedAt: holding.firstPurchasedAt,
          lastUpdatedAt: holding.lastUpdatedAt,
        })
      }
    }
  })

  // Generate daily portfolio snapshots
  const portfolioSnapshots: any[] = []
  for (let day = config.numDays; day >= 0; day--) {
    const snapshotDate = getDateDaysAgo(day)

    // Calculate holdings value at this point in time
    let holdingsValue = 0
    const breakdown: any[] = []

    holdings.forEach((holding, teamId) => {
      if (holding.quantity > 0) {
        const team = teams.find((t) => t._id.toString() === teamId)
        const currentPrice = priceMap.get(teamId) || 50
        const historicalPrice = getHistoricalPrice(currentPrice, day)
        const value = holding.quantity * historicalPrice

        holdingsValue += value

        if (team) {
          breakdown.push({
            teamId: team._id,
            teamName: team.full_name,
            value,
            gainLoss: value - holding.totalCost,
          })
        }
      }
    })

    // Get balance at this point (find last transaction before snapshot)
    const relevantTransactions = transactions.filter(
      (tx) => tx.createdAt <= snapshotDate
    )
    const snapshotBalance =
      relevantTransactions.length > 0
        ? relevantTransactions[relevantTransactions.length - 1]!.balanceAfter
        : startingBalance

    const totalValue = snapshotBalance + holdingsValue

    // Calculate unrealized gain/loss on current holdings (holdings value vs cost basis)
    let totalCost = 0
    holdings.forEach((holding) => {
      if (holding.quantity > 0) {
        totalCost += holding.totalCost
      }
    })
    const unrealizedGainLoss = holdingsValue - totalCost
    const unrealizedGainLossPercent =
      totalCost > 0 ? (unrealizedGainLoss / totalCost) * 100 : 0

    portfolioSnapshots.push({
      userId: clerkId,
      totalValue,
      cashBalance: snapshotBalance,
      holdingsValue,
      unrealizedGainLoss,
      unrealizedGainLossPercent,
      breakdown,
      snapshotAt: snapshotDate,
    })
  }

  // Calculate current holdings value
  let currentHoldingsValue = 0
  holdings.forEach((holding, teamId) => {
    if (holding.quantity > 0) {
      const currentPrice = priceMap.get(teamId) || 50
      currentHoldingsValue += holding.quantity * currentPrice
    }
  })

  // Adjust final balance to hit target portfolio value
  // Target portfolio value = cash balance + holdings value
  // So: cash balance = target - holdings value
  const adjustedBalance = targetPortfolioValue - currentHoldingsValue

  // Ensure balance doesn't go negative (minimum $100)
  finalBalance = Math.max(100, adjustedBalance)

  // Update only the current (last) snapshot with adjusted balance
  const currentSnapshot = portfolioSnapshots[portfolioSnapshots.length - 1]
  if (currentSnapshot) {
    currentSnapshot.cashBalance = finalBalance
    currentSnapshot.totalValue = finalBalance + currentHoldingsValue

    // Recalculate unrealized gains with adjusted total
    const totalCostBasis = currentSnapshot.breakdown.reduce(
      (sum: number, item: any) => sum + (item.value - item.gainLoss),
      0
    )
    currentSnapshot.unrealizedGainLoss = currentHoldingsValue - totalCostBasis
    currentSnapshot.unrealizedGainLossPercent =
      totalCostBasis > 0
        ? (currentSnapshot.unrealizedGainLoss / totalCostBasis) * 100
        : 0
  }

  const portfolioValue = finalBalance + currentHoldingsValue

  // Create user document
  const user = {
    clerkId,
    email,
    username,
    balance: finalBalance,
    deposits: startingBalance, // Track total deposits (starts at 10k)
    settings: {
      emailNotifications: Math.random() > 0.3,
      theme: ['light', 'dark', 'system'][randomInt(0, 2)],
    },
    lastLoginAt: getDateDaysAgo(randomInt(0, 3)),
    lastTradeAt:
      transactions.length > 0
        ? transactions[transactions.length - 1]!.createdAt
        : depositDate,
    createdAt: depositDate,
    updatedAt: now,
  }

  return {
    user,
    holdings: holdingsData,
    transactions,
    portfolioSnapshots,
    portfolioValue,
  }
}

// Delete all mock users function
async function deleteMockUsers() {
  try {
    console.log('📊 Connecting to MongoDB...')
    await connectDB()
    console.log('✅ Connected to MongoDB\n')

    console.log('🗑️  Deleting all mock users and their data...')

    if (config.dryRun) {
      const userCount = await UserModel.countDocuments({
        clerkId: /^mock_user_/,
      })
      const holdingCount = await HoldingModel.countDocuments({
        userId: /^mock_user_/,
      })
      const transactionCount = await TransactionModel.countDocuments({
        userId: /^mock_user_/,
      })
      const snapshotCount = await PortfolioHistoryModel.countDocuments({
        userId: /^mock_user_/,
      })

      console.log('\n⚠️  DRY RUN - Would delete:')
      console.log(`   Users: ${userCount}`)
      console.log(`   Holdings: ${holdingCount}`)
      console.log(`   Transactions: ${transactionCount}`)
      console.log(`   Portfolio snapshots: ${snapshotCount}`)
    } else {
      const deleteResult = await Promise.all([
        UserModel.deleteMany({ clerkId: /^mock_user_/ }),
        HoldingModel.deleteMany({ userId: /^mock_user_/ }),
        TransactionModel.deleteMany({ userId: /^mock_user_/ }),
        PortfolioHistoryModel.deleteMany({ userId: /^mock_user_/ }),
      ])

      console.log('\n✅ Deletion complete!')
      console.log(`   Users deleted: ${deleteResult[0].deletedCount}`)
      console.log(`   Holdings deleted: ${deleteResult[1].deletedCount}`)
      console.log(`   Transactions deleted: ${deleteResult[2].deletedCount}`)
      console.log(
        `   Portfolio snapshots deleted: ${deleteResult[3].deletedCount}`
      )
    }

    console.log('')
  } catch (error) {
    console.error('❌ Error deleting mock users:', error)
    process.exit(1)
  } finally {
    await mongoose.disconnect()
    console.log('👋 Disconnected from MongoDB')
  }
}

// Extend existing mock users function
async function extendMockUsers() {
  try {
    console.log('📊 Connecting to MongoDB...')
    await connectDB()
    console.log('✅ Connected to MongoDB\n')

    // Fetch teams and prices
    console.log('📥 Fetching teams and prices...')
    const teams = await TeamModel.find({ sport: 'NFL' }).lean()
    const teamPrices = await TeamPricesModel.find({}).lean()

    if (teams.length === 0) {
      throw new Error('No teams found in database. Please seed teams first.')
    }

    const priceMap = new Map<string, number>()
    teamPrices.forEach((tp) => {
      priceMap.set(tp.team_id.toString(), tp.current_price)
    })

    // Fetch existing mock users
    console.log('🔍 Finding existing mock users...')
    const existingUsers = await UserModel.find({
      clerkId: /^mock_user_/,
    }).lean()

    if (existingUsers.length === 0) {
      console.log(
        '⚠️  No existing mock users found. Use without --extend to create new users.'
      )
      return
    }

    console.log(`✅ Found ${existingUsers.length} existing mock users\n`)

    const stats = {
      usersProcessed: 0,
      transactionsCreated: 0,
      portfolioSnapshotsCreated: 0,
    }

    console.log(`📝 Adding ${config.numDays} more days of trading data...`)

    for (const user of existingUsers) {
      // Get user's existing holdings
      const userHoldings = await HoldingModel.find({
        userId: user.clerkId,
      }).lean()

      if (userHoldings.length === 0) continue

      const transactions: any[] = []
      const portfolioSnapshots: any[] = []

      // Generate additional transactions for existing holdings
      for (let day = config.numDays; day >= 1; day--) {
        const transactionDate = getDateDaysAgo(day)

        // 20% chance of a transaction each day
        if (Math.random() < 0.2) {
          const holding = userHoldings[randomInt(0, userHoldings.length - 1)]
          if (!holding) continue

          const currentPrice = priceMap.get(holding.teamId.toString()) || 50
          const historicalPrice = getHistoricalPrice(currentPrice, day)

          // Random buy or sell
          if (Math.random() < 0.6) {
            // Buy more shares
            const quantity = randomInt(
              config.minShares,
              Math.floor(config.maxShares / 2)
            )
            const totalCost = quantity * historicalPrice

            transactions.push({
              userId: user.clerkId,
              type: 'BUY',
              teamId: holding.teamId,
              quantity,
              pricePerShare: historicalPrice,
              amount: -totalCost,
              balanceAfter: user.balance - totalCost,
              description: `Bought ${quantity} more shares`,
              status: 'COMPLETED',
              createdAt: transactionDate,
            })
          } else if (holding.quantity > 10) {
            // Sell some shares
            const quantity = Math.min(
              randomInt(5, 20),
              Math.floor(holding.quantity / 2)
            )
            const totalRevenue = quantity * historicalPrice

            transactions.push({
              userId: user.clerkId,
              type: 'SELL',
              teamId: holding.teamId,
              quantity,
              pricePerShare: historicalPrice,
              amount: totalRevenue,
              balanceAfter: user.balance + totalRevenue,
              description: `Sold ${quantity} shares`,
              status: 'COMPLETED',
              createdAt: transactionDate,
            })
          }
        }

        // Add random dividend (10% chance per day)
        if (Math.random() < 0.1) {
          const holding = userHoldings[randomInt(0, userHoldings.length - 1)]
          if (holding && holding.quantity > 0) {
            const dividendAmount = holding.quantity * config.dividendPerWin

            transactions.push({
              userId: user.clerkId,
              type: 'DIVIDEND',
              teamId: holding.teamId,
              quantity: holding.quantity,
              amount: dividendAmount,
              balanceAfter: user.balance + dividendAmount,
              description: 'Dividend payment',
              status: 'COMPLETED',
              createdAt: transactionDate,
            })
          }
        }
      }

      // Generate portfolio snapshots for the extended period
      for (let day = config.numDays; day >= 0; day--) {
        const snapshotDate = getDateDaysAgo(day)

        let holdingsValue = 0
        const breakdown: any[] = []

        for (const holding of userHoldings) {
          const currentPrice = priceMap.get(holding.teamId.toString()) || 50
          const historicalPrice = getHistoricalPrice(currentPrice, day)
          const value = holding.quantity * historicalPrice

          holdingsValue += value

          const team = teams.find(
            (t) => t._id.toString() === holding.teamId.toString()
          )
          if (team) {
            breakdown.push({
              teamId: holding.teamId,
              teamName: team.full_name,
              value,
              gainLoss: value - holding.totalCost,
            })
          }
        }

        const totalValue = user.balance + holdingsValue

        // Calculate unrealized gain/loss on current holdings
        let totalCost = 0
        for (const holding of userHoldings) {
          if (holding.quantity > 0) {
            totalCost += holding.totalCost
          }
        }
        const unrealizedGainLoss = holdingsValue - totalCost
        const unrealizedGainLossPercent =
          totalCost > 0 ? (unrealizedGainLoss / totalCost) * 100 : 0

        portfolioSnapshots.push({
          userId: user.clerkId,
          totalValue,
          cashBalance: user.balance,
          holdingsValue,
          unrealizedGainLoss,
          unrealizedGainLossPercent,
          breakdown,
          snapshotAt: snapshotDate,
        })
      }

      // Insert data for this user
      if (!config.dryRun) {
        if (transactions.length > 0) {
          await TransactionModel.insertMany(transactions, { ordered: false })
        }
        if (portfolioSnapshots.length > 0) {
          await PortfolioHistoryModel.insertMany(portfolioSnapshots, {
            ordered: false,
          })
        }
      }

      stats.usersProcessed++
      stats.transactionsCreated += transactions.length
      stats.portfolioSnapshotsCreated += portfolioSnapshots.length

      if (stats.usersProcessed % 10 === 0) {
        console.log(`  ✅ Processed ${stats.usersProcessed} users...`)
      }
    }

    // Print summary
    console.log('\n' + '='.repeat(60))
    console.log('📊 SUMMARY')
    console.log('='.repeat(60))
    console.log(`Users processed:            ${stats.usersProcessed}`)
    console.log(`Transactions added:         ${stats.transactionsCreated}`)
    console.log(
      `Portfolio snapshots added:  ${stats.portfolioSnapshotsCreated}`
    )

    if (config.dryRun) {
      console.log('\n⚠️  DRY RUN - No data was written to database')
    }

    console.log('\n✅ Extension complete!\n')
  } catch (error) {
    console.error('❌ Error extending mock users:', error)
    process.exit(1)
  } finally {
    await mongoose.disconnect()
    console.log('👋 Disconnected from MongoDB')
  }
}

// Main generation function
async function generateMockUsers() {
  try {
    // Connect to database
    console.log('📊 Connecting to MongoDB...')
    await connectDB()
    console.log('✅ Connected to MongoDB\n')

    // Fetch teams and prices
    console.log('📥 Fetching teams and prices...')
    const teams = await TeamModel.find({ sport: 'NFL' }).lean()
    const teamPrices = await TeamPricesModel.find({}).lean()

    if (teams.length === 0) {
      throw new Error('No teams found in database. Please seed teams first.')
    }

    console.log(`✅ Found ${teams.length} teams\n`)

    // Create price lookup
    const priceMap = new Map<string, number>()
    teamPrices.forEach((tp) => {
      priceMap.set(tp.team_id.toString(), tp.current_price)
    })

    // Clean existing mock users if requested
    if (config.cleanFirst && !config.dryRun) {
      console.log('🧹 Cleaning existing mock users...')
      const deleteResult = await Promise.all([
        UserModel.deleteMany({ clerkId: /^mock_user_/ }),
        HoldingModel.deleteMany({ userId: /^mock_user_/ }),
        TransactionModel.deleteMany({ userId: /^mock_user_/ }),
        PortfolioHistoryModel.deleteMany({ userId: /^mock_user_/ }),
      ])
      console.log(
        `✅ Deleted ${deleteResult[0].deletedCount} users and related data\n`
      )
    }

    // Statistics
    const stats = {
      usersCreated: 0,
      holdingsCreated: 0,
      transactionsCreated: 0,
      portfolioSnapshotsCreated: 0,
      totalValue: 0,
      minValue: Infinity,
      maxValue: 0,
    }

    // Generate users in batches
    const batchSize = 10
    for (
      let batch = 0;
      batch < Math.ceil(config.numUsers / batchSize);
      batch++
    ) {
      const batchStart = batch * batchSize
      const batchEnd = Math.min(batchStart + batchSize, config.numUsers)

      console.log(`\n📝 Processing users ${batchStart + 1}-${batchEnd}...`)

      const usersData: any[] = []
      const holdingsData: any[] = []
      const transactionsData: any[] = []
      const portfolioSnapshotsData: any[] = []

      for (let i = batchStart; i < batchEnd; i++) {
        const userData = generateUserData(i, teams, priceMap)

        usersData.push(userData.user)
        holdingsData.push(...userData.holdings)
        transactionsData.push(...userData.transactions)
        portfolioSnapshotsData.push(...userData.portfolioSnapshots)

        stats.totalValue += userData.portfolioValue
        stats.minValue = Math.min(stats.minValue, userData.portfolioValue)
        stats.maxValue = Math.max(stats.maxValue, userData.portfolioValue)
      }

      if (!config.dryRun) {
        // Insert batch
        if (usersData.length > 0)
          await UserModel.insertMany(usersData, { ordered: false })
        if (holdingsData.length > 0)
          await HoldingModel.insertMany(holdingsData, { ordered: false })
        if (transactionsData.length > 0)
          await TransactionModel.insertMany(transactionsData, {
            ordered: false,
          })
        if (portfolioSnapshotsData.length > 0)
          await PortfolioHistoryModel.insertMany(portfolioSnapshotsData, {
            ordered: false,
          })
      }

      stats.usersCreated += usersData.length
      stats.holdingsCreated += holdingsData.length
      stats.transactionsCreated += transactionsData.length
      stats.portfolioSnapshotsCreated += portfolioSnapshotsData.length

      console.log(`  ✅ Batch ${batch + 1} complete`)
    }

    // Print summary
    console.log('\n' + '='.repeat(60))
    console.log('📊 SUMMARY')
    console.log('='.repeat(60))
    console.log(`Users created:              ${stats.usersCreated}`)
    console.log(`Holdings created:           ${stats.holdingsCreated}`)
    console.log(`Transactions created:       ${stats.transactionsCreated}`)
    console.log(
      `Portfolio snapshots:        ${stats.portfolioSnapshotsCreated}`
    )
    console.log(
      `Average portfolio value:    $${(stats.totalValue / stats.usersCreated).toFixed(2)}`
    )
    console.log(`Min portfolio value:        $${stats.minValue.toFixed(2)}`)
    console.log(`Max portfolio value:        $${stats.maxValue.toFixed(2)}`)

    if (config.dryRun) {
      console.log('\n⚠️  DRY RUN - No data was written to database')
    }

    console.log('\n✅ Mock user generation complete!\n')
  } catch (error) {
    console.error('❌ Error generating mock users:', error)
    process.exit(1)
  } finally {
    await mongoose.disconnect()
    console.log('👋 Disconnected from MongoDB')
  }
}

// Run the script
async function main() {
  if (config.deleteOnly) {
    await deleteMockUsers()
  } else if (config.extendExisting) {
    await extendMockUsers()
  } else {
    await generateMockUsers()
  }
}

main().catch(console.error)
