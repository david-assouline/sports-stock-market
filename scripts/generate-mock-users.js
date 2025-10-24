#!/usr/bin/env tsx
'use strict'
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
var __awaiter =
  (this && this.__awaiter) ||
  function (thisArg, _arguments, P, generator) {
    function adopt(value) {
      return value instanceof P
        ? value
        : new P(function (resolve) {
            resolve(value)
          })
    }
    return new (P || (P = Promise))(function (resolve, reject) {
      function fulfilled(value) {
        try {
          step(generator.next(value))
        } catch (e) {
          reject(e)
        }
      }
      function rejected(value) {
        try {
          step(generator['throw'](value))
        } catch (e) {
          reject(e)
        }
      }
      function step(result) {
        result.done
          ? resolve(result.value)
          : adopt(result.value).then(fulfilled, rejected)
      }
      step((generator = generator.apply(thisArg, _arguments || [])).next())
    })
  }
var __generator =
  (this && this.__generator) ||
  function (thisArg, body) {
    var _ = {
        label: 0,
        sent: function () {
          if (t[0] & 1) throw t[1]
          return t[1]
        },
        trys: [],
        ops: [],
      },
      f,
      y,
      t,
      g = Object.create(
        (typeof Iterator === 'function' ? Iterator : Object).prototype
      )
    return (
      (g.next = verb(0)),
      (g['throw'] = verb(1)),
      (g['return'] = verb(2)),
      typeof Symbol === 'function' &&
        (g[Symbol.iterator] = function () {
          return this
        }),
      g
    )
    function verb(n) {
      return function (v) {
        return step([n, v])
      }
    }
    function step(op) {
      if (f) throw new TypeError('Generator is already executing.')
      while ((g && ((g = 0), op[0] && (_ = 0)), _))
        try {
          if (
            ((f = 1),
            y &&
              (t =
                op[0] & 2
                  ? y['return']
                  : op[0]
                    ? y['throw'] || ((t = y['return']) && t.call(y), 0)
                    : y.next) &&
              !(t = t.call(y, op[1])).done)
          )
            return t
          if (((y = 0), t)) op = [op[0] & 2, t.value]
          switch (op[0]) {
            case 0:
            case 1:
              t = op
              break
            case 4:
              _.label++
              return { value: op[1], done: false }
            case 5:
              _.label++
              y = op[1]
              op = [0]
              continue
            case 7:
              op = _.ops.pop()
              _.trys.pop()
              continue
            default:
              if (
                !((t = _.trys), (t = t.length > 0 && t[t.length - 1])) &&
                (op[0] === 6 || op[0] === 2)
              ) {
                _ = 0
                continue
              }
              if (op[0] === 3 && (!t || (op[1] > t[0] && op[1] < t[3]))) {
                _.label = op[1]
                break
              }
              if (op[0] === 6 && _.label < t[1]) {
                _.label = t[1]
                t = op
                break
              }
              if (t && _.label < t[2]) {
                _.label = t[2]
                _.ops.push(op)
                break
              }
              if (t[2]) _.ops.pop()
              _.trys.pop()
              continue
          }
          op = body.call(thisArg, _)
        } catch (e) {
          op = [6, e]
          y = 0
        } finally {
          f = t = 0
        }
      if (op[0] & 5) throw op[1]
      return { value: op[0] ? op[1] : void 0, done: true }
    }
  }
var __spreadArray =
  (this && this.__spreadArray) ||
  function (to, from, pack) {
    if (pack || arguments.length === 2)
      for (var i = 0, l = from.length, ar; i < l; i++) {
        if (ar || !(i in from)) {
          if (!ar) ar = Array.prototype.slice.call(from, 0, i)
          ar[i] = from[i]
        }
      }
    return to.concat(ar || Array.prototype.slice.call(from))
  }
Object.defineProperty(exports, '__esModule', { value: true })
// Load environment variables first
var dotenv_1 = require('dotenv')
var path_1 = require('path')
;(0, dotenv_1.config)({
  path: (0, path_1.resolve)(process.cwd(), '.env.local'),
})
var mongoose_1 = require('mongoose')
var mongoose_2 = require('../src/lib/db/mongoose')
var User_1 = require('../src/lib/db/models/User')
var Holding_1 = require('../src/lib/db/models/Holding')
var Transaction_1 = require('../src/lib/db/models/Transaction')
var PortfolioHistory_1 = require('../src/lib/db/models/PortfolioHistory')
var Team_1 = require('../src/lib/db/models/Team')
var TeamPrices_1 = require('../src/lib/db/models/TeamPrices')
var config = {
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
process.argv.forEach(function (arg, i) {
  if (arg === '--users' && process.argv[i + 1]) {
    config.numUsers = parseInt(process.argv[i + 1])
  } else if (arg === '--days' && process.argv[i + 1]) {
    config.numDays = parseInt(process.argv[i + 1])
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
function randomInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min
}
function randomFloat(min, max) {
  return Math.random() * (max - min) + min
}
function shuffleArray(array) {
  var shuffled = __spreadArray([], array, true)
  for (var i = shuffled.length - 1; i > 0; i--) {
    var j = Math.floor(Math.random() * (i + 1))
    var temp = shuffled[i]
    if (temp !== undefined && shuffled[j] !== undefined) {
      shuffled[i] = shuffled[j]
      shuffled[j] = temp
    }
  }
  return shuffled
}
function generateUsername(index) {
  var adjectives = [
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
  var nouns = [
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
  var adjective = adjectives[randomInt(0, adjectives.length - 1)] || 'Swift'
  var noun = nouns[randomInt(0, nouns.length - 1)] || 'Trader'
  var number = randomInt(100, 9999)
  return ''.concat(adjective).concat(noun).concat(number)
}
function generateEmail(index) {
  return 'mockuser'.concat(index + 1, '@sportystocks.test')
}
function generateClerkId(index) {
  return 'mock_user_'.concat(index + 1)
}
function getDateDaysAgo(days) {
  var date = new Date()
  date.setDate(date.getDate() - days)
  return date
}
function getHistoricalPrice(currentPrice, daysAgo) {
  // Simulate price fluctuation over time with some randomness
  var variance = randomFloat(-config.priceVariance, config.priceVariance)
  var timeDecay = (daysAgo / config.numDays) * 0.1 // Slight downward trend for older prices
  return currentPrice * (1 + variance - timeDecay)
}
function generateUserData(userIndex, teams, priceMap) {
  var clerkId = generateClerkId(userIndex)
  var username = generateUsername(userIndex)
  var email = generateEmail(userIndex)
  // Determine user's trading strategy
  var strategy = ['conservative', 'moderate', 'aggressive'][randomInt(0, 2)]
  var numHoldings =
    strategy === 'aggressive'
      ? randomInt(config.maxHoldings - 2, config.maxHoldings)
      : strategy === 'moderate'
        ? randomInt(config.minHoldings + 2, config.maxHoldings - 2)
        : randomInt(config.minHoldings, config.minHoldings + 2)
  // Everyone starts with 10k (this is the deposits field)
  var startingBalance = config.startingBalance
  // Determine target portfolio value range based on distribution
  // 15% poor traders: $4k-$7k (40-70% of starting balance)
  // 70% average traders: $7k-$13k (70-130% of starting balance)
  // 15% skilled traders: $13k-$18k (130-180% of starting balance)
  var rand = Math.random()
  var targetPortfolioMultiplier
  var traderSkill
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
  var targetPortfolioValue = startingBalance * targetPortfolioMultiplier
  // Select random teams for this user
  var selectedTeams = shuffleArray(teams).slice(0, numHoldings)
  // Generate transactions over time
  var transactions = []
  var holdings = new Map()
  var balance = startingBalance
  var now = new Date()
  // Initial deposit transaction
  var depositDate = getDateDaysAgo(config.numDays)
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
  selectedTeams.forEach(function (team, index) {
    var teamId = team._id.toString()
    var currentPrice = priceMap.get(teamId) || 50
    // Stagger purchases over the history period
    var daysAgo =
      Math.floor((config.numDays / numHoldings) * index) + randomInt(0, 5)
    var purchaseDate = getDateDaysAgo(daysAgo)
    var historicalPrice = getHistoricalPrice(currentPrice, daysAgo)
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
    var quantity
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
    var totalCost = quantity * historicalPrice
    balance -= totalCost
    transactions.push({
      userId: clerkId,
      type: 'BUY',
      teamId: team._id,
      quantity: quantity,
      pricePerShare: historicalPrice,
      amount: -totalCost,
      balanceAfter: balance,
      description: 'Bought '
        .concat(quantity, ' shares of ')
        .concat(team.full_name),
      status: 'COMPLETED',
      createdAt: purchaseDate,
    })
    holdings.set(teamId, {
      quantity: quantity,
      totalCost: totalCost,
      firstPurchasedAt: purchaseDate,
      lastUpdatedAt: purchaseDate,
    })
  })
  // Occasionally add sell transactions
  if (Math.random() < config.sellProbability && holdings.size > 1) {
    var holdingEntries = Array.from(holdings.entries())
    var randomHolding = holdingEntries[randomInt(0, holdingEntries.length - 1)]
    if (randomHolding) {
      var teamId_1 = randomHolding[0],
        holding = randomHolding[1]
      var team = teams.find(function (t) {
        return t._id.toString() === teamId_1
      })
      if (team) {
        var sellQuantity = Math.floor(holding.quantity * randomFloat(0.2, 0.5))
        var daysAgo = randomInt(5, 15)
        var sellDate = getDateDaysAgo(daysAgo)
        var currentPrice = priceMap.get(teamId_1) || 50
        var sellPrice = getHistoricalPrice(currentPrice, daysAgo)
        // Apply trader skill to sell price (inverse of buy logic)
        // Poor traders sell at bad times (lower prices)
        // Skilled traders sell at good times (higher prices)
        if (traderSkill < 0.7) {
          sellPrice *= randomFloat(0.9, 0.95) // Poor trader: sells 5-10% below market
        } else if (traderSkill > 1.0) {
          sellPrice *= randomFloat(1.03, 1.08) // Skilled trader: sells 3-8% above market
        }
        var sellAmount = sellQuantity * sellPrice
        balance += sellAmount
        transactions.push({
          userId: clerkId,
          type: 'SELL',
          teamId: team._id,
          quantity: sellQuantity,
          pricePerShare: sellPrice,
          amount: sellAmount,
          balanceAfter: balance,
          description: 'Sold '
            .concat(sellQuantity, ' shares of ')
            .concat(team.full_name),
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
  var numDividends = randomInt(1, 3)
  var _loop_1 = function (i) {
    var holdingEntries = Array.from(holdings.entries())
    if (holdingEntries.length > 0) {
      var randomHolding =
        holdingEntries[randomInt(0, holdingEntries.length - 1)]
      if (randomHolding) {
        var teamId_2 = randomHolding[0],
          holding = randomHolding[1]
        var team = teams.find(function (t) {
          return t._id.toString() === teamId_2
        })
        if (team && holding.quantity > 0) {
          var dividendAmount = holding.quantity * config.dividendPerWin
          var daysAgo = randomInt(1, config.numDays - 5)
          var dividendDate = getDateDaysAgo(daysAgo)
          balance += dividendAmount
          transactions.push({
            userId: clerkId,
            type: 'DIVIDEND',
            teamId: team._id,
            quantity: holding.quantity,
            amount: dividendAmount,
            balanceAfter: balance,
            description: 'Dividend from '.concat(team.full_name, ' win'),
            status: 'COMPLETED',
            createdAt: dividendDate,
          })
        }
      }
    }
  }
  for (var i = 0; i < numDividends; i++) {
    _loop_1(i)
  }
  // Sort transactions by date
  transactions.sort(function (a, b) {
    return a.createdAt.getTime() - b.createdAt.getTime()
  })
  // Recalculate final balance based on sorted transactions
  var finalBalance = startingBalance
  transactions.forEach(function (tx) {
    finalBalance += tx.amount
    tx.balanceAfter = finalBalance
  })
  // Create holdings documents
  var holdingsData = []
  holdings.forEach(function (holding, teamId) {
    if (holding.quantity > 0) {
      var team = teams.find(function (t) {
        return t._id.toString() === teamId
      })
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
  var portfolioSnapshots = []
  var _loop_2 = function (day) {
    var snapshotDate = getDateDaysAgo(day)
    // Calculate holdings value at this point in time
    var holdingsValue = 0
    var breakdown = []
    holdings.forEach(function (holding, teamId) {
      if (holding.quantity > 0) {
        var team = teams.find(function (t) {
          return t._id.toString() === teamId
        })
        var currentPrice = priceMap.get(teamId) || 50
        var historicalPrice = getHistoricalPrice(currentPrice, day)
        var value = holding.quantity * historicalPrice
        holdingsValue += value
        if (team) {
          breakdown.push({
            teamId: team._id,
            teamName: team.full_name,
            value: value,
            gainLoss: value - holding.totalCost,
          })
        }
      }
    })
    // Get balance at this point (find last transaction before snapshot)
    var relevantTransactions = transactions.filter(function (tx) {
      return tx.createdAt <= snapshotDate
    })
    var snapshotBalance =
      relevantTransactions.length > 0
        ? relevantTransactions[relevantTransactions.length - 1].balanceAfter
        : startingBalance
    var totalValue = snapshotBalance + holdingsValue
    // Calculate unrealized gain/loss on current holdings (holdings value vs cost basis)
    var totalCost = 0
    holdings.forEach(function (holding) {
      if (holding.quantity > 0) {
        totalCost += holding.totalCost
      }
    })
    var unrealizedGainLoss = holdingsValue - totalCost
    var unrealizedGainLossPercent =
      totalCost > 0 ? (unrealizedGainLoss / totalCost) * 100 : 0
    portfolioSnapshots.push({
      userId: clerkId,
      totalValue: totalValue,
      cashBalance: snapshotBalance,
      holdingsValue: holdingsValue,
      unrealizedGainLoss: unrealizedGainLoss,
      unrealizedGainLossPercent: unrealizedGainLossPercent,
      breakdown: breakdown,
      snapshotAt: snapshotDate,
    })
  }
  for (var day = config.numDays; day >= 0; day--) {
    _loop_2(day)
  }
  // Calculate current holdings value
  var currentHoldingsValue = 0
  holdings.forEach(function (holding, teamId) {
    if (holding.quantity > 0) {
      var currentPrice = priceMap.get(teamId) || 50
      currentHoldingsValue += holding.quantity * currentPrice
    }
  })
  // Adjust final balance to hit target portfolio value
  // Target portfolio value = cash balance + holdings value
  // So: cash balance = target - holdings value
  var adjustedBalance = targetPortfolioValue - currentHoldingsValue
  // Ensure balance doesn't go negative (minimum $100)
  finalBalance = Math.max(100, adjustedBalance)
  // Update only the current (last) snapshot with adjusted balance
  var currentSnapshot = portfolioSnapshots[portfolioSnapshots.length - 1]
  if (currentSnapshot) {
    currentSnapshot.cashBalance = finalBalance
    currentSnapshot.totalValue = finalBalance + currentHoldingsValue
    // Recalculate unrealized gains with adjusted total
    var totalCostBasis = currentSnapshot.breakdown.reduce(function (sum, item) {
      return sum + (item.value - item.gainLoss)
    }, 0)
    currentSnapshot.unrealizedGainLoss = currentHoldingsValue - totalCostBasis
    currentSnapshot.unrealizedGainLossPercent =
      totalCostBasis > 0
        ? (currentSnapshot.unrealizedGainLoss / totalCostBasis) * 100
        : 0
  }
  var portfolioValue = finalBalance + currentHoldingsValue
  // Create user document
  var user = {
    clerkId: clerkId,
    email: email,
    username: username,
    balance: finalBalance,
    deposits: startingBalance, // Track total deposits (starts at 10k)
    settings: {
      emailNotifications: Math.random() > 0.3,
      theme: ['light', 'dark', 'system'][randomInt(0, 2)],
    },
    lastLoginAt: getDateDaysAgo(randomInt(0, 3)),
    lastTradeAt:
      transactions.length > 0
        ? transactions[transactions.length - 1].createdAt
        : depositDate,
    createdAt: depositDate,
    updatedAt: now,
  }
  return {
    user: user,
    holdings: holdingsData,
    transactions: transactions,
    portfolioSnapshots: portfolioSnapshots,
    portfolioValue: portfolioValue,
  }
}
// Delete all mock users function
function deleteMockUsers() {
  return __awaiter(this, void 0, void 0, function () {
    var userCount,
      holdingCount,
      transactionCount,
      snapshotCount,
      deleteResult,
      error_1
    return __generator(this, function (_a) {
      switch (_a.label) {
        case 0:
          _a.trys.push([0, 9, 10, 12])
          console.log('📊 Connecting to MongoDB...')
          return [4 /*yield*/, (0, mongoose_2.default)()]
        case 1:
          _a.sent()
          console.log('✅ Connected to MongoDB\n')
          console.log('🗑️  Deleting all mock users and their data...')
          if (!config.dryRun) return [3 /*break*/, 6]
          return [
            4 /*yield*/,
            User_1.default.countDocuments({
              clerkId: /^mock_user_/,
            }),
          ]
        case 2:
          userCount = _a.sent()
          return [
            4 /*yield*/,
            Holding_1.default.countDocuments({
              userId: /^mock_user_/,
            }),
          ]
        case 3:
          holdingCount = _a.sent()
          return [
            4 /*yield*/,
            Transaction_1.default.countDocuments({
              userId: /^mock_user_/,
            }),
          ]
        case 4:
          transactionCount = _a.sent()
          return [
            4 /*yield*/,
            PortfolioHistory_1.default.countDocuments({
              userId: /^mock_user_/,
            }),
          ]
        case 5:
          snapshotCount = _a.sent()
          console.log('\n⚠️  DRY RUN - Would delete:')
          console.log('   Users: '.concat(userCount))
          console.log('   Holdings: '.concat(holdingCount))
          console.log('   Transactions: '.concat(transactionCount))
          console.log('   Portfolio snapshots: '.concat(snapshotCount))
          return [3 /*break*/, 8]
        case 6:
          return [
            4 /*yield*/,
            Promise.all([
              User_1.default.deleteMany({ clerkId: /^mock_user_/ }),
              Holding_1.default.deleteMany({ userId: /^mock_user_/ }),
              Transaction_1.default.deleteMany({ userId: /^mock_user_/ }),
              PortfolioHistory_1.default.deleteMany({ userId: /^mock_user_/ }),
            ]),
          ]
        case 7:
          deleteResult = _a.sent()
          console.log('\n✅ Deletion complete!')
          console.log('   Users deleted: '.concat(deleteResult[0].deletedCount))
          console.log(
            '   Holdings deleted: '.concat(deleteResult[1].deletedCount)
          )
          console.log(
            '   Transactions deleted: '.concat(deleteResult[2].deletedCount)
          )
          console.log(
            '   Portfolio snapshots deleted: '.concat(
              deleteResult[3].deletedCount
            )
          )
          _a.label = 8
        case 8:
          console.log('')
          return [3 /*break*/, 12]
        case 9:
          error_1 = _a.sent()
          console.error('❌ Error deleting mock users:', error_1)
          process.exit(1)
          return [3 /*break*/, 12]
        case 10:
          return [4 /*yield*/, mongoose_1.default.disconnect()]
        case 11:
          _a.sent()
          console.log('👋 Disconnected from MongoDB')
          return [7 /*endfinally*/]
        case 12:
          return [2 /*return*/]
      }
    })
  })
}
// Extend existing mock users function
function extendMockUsers() {
  return __awaiter(this, void 0, void 0, function () {
    var teams,
      teamPrices,
      priceMap_1,
      existingUsers,
      stats,
      _i,
      existingUsers_1,
      user,
      userHoldings,
      transactions,
      portfolioSnapshots,
      day,
      transactionDate,
      holding,
      currentPrice,
      historicalPrice,
      quantity,
      totalCost,
      quantity,
      totalRevenue,
      holding,
      dividendAmount,
      day,
      snapshotDate,
      holdingsValue,
      breakdown,
      _loop_3,
      _a,
      userHoldings_1,
      holding,
      totalValue,
      totalCost,
      _b,
      userHoldings_2,
      holding,
      unrealizedGainLoss,
      unrealizedGainLossPercent,
      error_2
    return __generator(this, function (_c) {
      switch (_c.label) {
        case 0:
          _c.trys.push([0, 13, 14, 16])
          console.log('📊 Connecting to MongoDB...')
          return [4 /*yield*/, (0, mongoose_2.default)()]
        case 1:
          _c.sent()
          console.log('✅ Connected to MongoDB\n')
          // Fetch teams and prices
          console.log('📥 Fetching teams and prices...')
          return [4 /*yield*/, Team_1.default.find({ sport: 'NFL' }).lean()]
        case 2:
          teams = _c.sent()
          return [4 /*yield*/, TeamPrices_1.default.find({}).lean()]
        case 3:
          teamPrices = _c.sent()
          if (teams.length === 0) {
            throw new Error(
              'No teams found in database. Please seed teams first.'
            )
          }
          priceMap_1 = new Map()
          teamPrices.forEach(function (tp) {
            priceMap_1.set(tp.team_id.toString(), tp.current_price)
          })
          // Fetch existing mock users
          console.log('🔍 Finding existing mock users...')
          return [
            4 /*yield*/,
            User_1.default
              .find({
                clerkId: /^mock_user_/,
              })
              .lean(),
          ]
        case 4:
          existingUsers = _c.sent()
          if (existingUsers.length === 0) {
            console.log(
              '⚠️  No existing mock users found. Use without --extend to create new users.'
            )
            return [2 /*return*/]
          }
          console.log(
            '\u2705 Found '.concat(
              existingUsers.length,
              ' existing mock users\n'
            )
          )
          stats = {
            usersProcessed: 0,
            transactionsCreated: 0,
            portfolioSnapshotsCreated: 0,
          }
          console.log(
            '\uD83D\uDCDD Adding '.concat(
              config.numDays,
              ' more days of trading data...'
            )
          )
          ;((_i = 0), (existingUsers_1 = existingUsers))
          _c.label = 5
        case 5:
          if (!(_i < existingUsers_1.length)) return [3 /*break*/, 12]
          user = existingUsers_1[_i]
          return [
            4 /*yield*/,
            Holding_1.default
              .find({
                userId: user.clerkId,
              })
              .lean(),
          ]
        case 6:
          userHoldings = _c.sent()
          if (userHoldings.length === 0) return [3 /*break*/, 11]
          transactions = []
          portfolioSnapshots = []
          // Generate additional transactions for existing holdings
          for (day = config.numDays; day >= 1; day--) {
            transactionDate = getDateDaysAgo(day)
            // 20% chance of a transaction each day
            if (Math.random() < 0.2) {
              holding = userHoldings[randomInt(0, userHoldings.length - 1)]
              if (!holding) continue
              currentPrice = priceMap_1.get(holding.teamId.toString()) || 50
              historicalPrice = getHistoricalPrice(currentPrice, day)
              // Random buy or sell
              if (Math.random() < 0.6) {
                quantity = randomInt(
                  config.minShares,
                  Math.floor(config.maxShares / 2)
                )
                totalCost = quantity * historicalPrice
                transactions.push({
                  userId: user.clerkId,
                  type: 'BUY',
                  teamId: holding.teamId,
                  quantity: quantity,
                  pricePerShare: historicalPrice,
                  amount: -totalCost,
                  balanceAfter: user.balance - totalCost,
                  description: 'Bought '.concat(quantity, ' more shares'),
                  status: 'COMPLETED',
                  createdAt: transactionDate,
                })
              } else if (holding.quantity > 10) {
                quantity = Math.min(
                  randomInt(5, 20),
                  Math.floor(holding.quantity / 2)
                )
                totalRevenue = quantity * historicalPrice
                transactions.push({
                  userId: user.clerkId,
                  type: 'SELL',
                  teamId: holding.teamId,
                  quantity: quantity,
                  pricePerShare: historicalPrice,
                  amount: totalRevenue,
                  balanceAfter: user.balance + totalRevenue,
                  description: 'Sold '.concat(quantity, ' shares'),
                  status: 'COMPLETED',
                  createdAt: transactionDate,
                })
              }
            }
            // Add random dividend (10% chance per day)
            if (Math.random() < 0.1) {
              holding = userHoldings[randomInt(0, userHoldings.length - 1)]
              if (holding && holding.quantity > 0) {
                dividendAmount = holding.quantity * config.dividendPerWin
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
          for (day = config.numDays; day >= 0; day--) {
            snapshotDate = getDateDaysAgo(day)
            holdingsValue = 0
            breakdown = []
            _loop_3 = function (holding) {
              var currentPrice = priceMap_1.get(holding.teamId.toString()) || 50
              var historicalPrice = getHistoricalPrice(currentPrice, day)
              var value = holding.quantity * historicalPrice
              holdingsValue += value
              var team = teams.find(function (t) {
                return t._id.toString() === holding.teamId.toString()
              })
              if (team) {
                breakdown.push({
                  teamId: holding.teamId,
                  teamName: team.full_name,
                  value: value,
                  gainLoss: value - holding.totalCost,
                })
              }
            }
            for (
              _a = 0, userHoldings_1 = userHoldings;
              _a < userHoldings_1.length;
              _a++
            ) {
              holding = userHoldings_1[_a]
              _loop_3(holding)
            }
            totalValue = user.balance + holdingsValue
            totalCost = 0
            for (
              _b = 0, userHoldings_2 = userHoldings;
              _b < userHoldings_2.length;
              _b++
            ) {
              holding = userHoldings_2[_b]
              if (holding.quantity > 0) {
                totalCost += holding.totalCost
              }
            }
            unrealizedGainLoss = holdingsValue - totalCost
            unrealizedGainLossPercent =
              totalCost > 0 ? (unrealizedGainLoss / totalCost) * 100 : 0
            portfolioSnapshots.push({
              userId: user.clerkId,
              totalValue: totalValue,
              cashBalance: user.balance,
              holdingsValue: holdingsValue,
              unrealizedGainLoss: unrealizedGainLoss,
              unrealizedGainLossPercent: unrealizedGainLossPercent,
              breakdown: breakdown,
              snapshotAt: snapshotDate,
            })
          }
          if (!!config.dryRun) return [3 /*break*/, 10]
          if (!(transactions.length > 0)) return [3 /*break*/, 8]
          return [
            4 /*yield*/,
            Transaction_1.default.insertMany(transactions, { ordered: false }),
          ]
        case 7:
          _c.sent()
          _c.label = 8
        case 8:
          if (!(portfolioSnapshots.length > 0)) return [3 /*break*/, 10]
          return [
            4 /*yield*/,
            PortfolioHistory_1.default.insertMany(portfolioSnapshots, {
              ordered: false,
            }),
          ]
        case 9:
          _c.sent()
          _c.label = 10
        case 10:
          stats.usersProcessed++
          stats.transactionsCreated += transactions.length
          stats.portfolioSnapshotsCreated += portfolioSnapshots.length
          if (stats.usersProcessed % 10 === 0) {
            console.log(
              '  \u2705 Processed '.concat(stats.usersProcessed, ' users...')
            )
          }
          _c.label = 11
        case 11:
          _i++
          return [3 /*break*/, 5]
        case 12:
          // Print summary
          console.log('\n' + '='.repeat(60))
          console.log('📊 SUMMARY')
          console.log('='.repeat(60))
          console.log(
            'Users processed:            '.concat(stats.usersProcessed)
          )
          console.log(
            'Transactions added:         '.concat(stats.transactionsCreated)
          )
          console.log(
            'Portfolio snapshots added:  '.concat(
              stats.portfolioSnapshotsCreated
            )
          )
          if (config.dryRun) {
            console.log('\n⚠️  DRY RUN - No data was written to database')
          }
          console.log('\n✅ Extension complete!\n')
          return [3 /*break*/, 16]
        case 13:
          error_2 = _c.sent()
          console.error('❌ Error extending mock users:', error_2)
          process.exit(1)
          return [3 /*break*/, 16]
        case 14:
          return [4 /*yield*/, mongoose_1.default.disconnect()]
        case 15:
          _c.sent()
          console.log('👋 Disconnected from MongoDB')
          return [7 /*endfinally*/]
        case 16:
          return [2 /*return*/]
      }
    })
  })
}
// Main generation function
function generateMockUsers() {
  return __awaiter(this, void 0, void 0, function () {
    var teams,
      teamPrices,
      priceMap_2,
      deleteResult,
      stats,
      batchSize,
      batch,
      batchStart,
      batchEnd,
      usersData,
      holdingsData,
      transactionsData,
      portfolioSnapshotsData,
      i,
      userData,
      error_3
    return __generator(this, function (_a) {
      switch (_a.label) {
        case 0:
          _a.trys.push([0, 17, 18, 20])
          // Connect to database
          console.log('📊 Connecting to MongoDB...')
          return [4 /*yield*/, (0, mongoose_2.default)()]
        case 1:
          _a.sent()
          console.log('✅ Connected to MongoDB\n')
          // Fetch teams and prices
          console.log('📥 Fetching teams and prices...')
          return [4 /*yield*/, Team_1.default.find({ sport: 'NFL' }).lean()]
        case 2:
          teams = _a.sent()
          return [4 /*yield*/, TeamPrices_1.default.find({}).lean()]
        case 3:
          teamPrices = _a.sent()
          if (teams.length === 0) {
            throw new Error(
              'No teams found in database. Please seed teams first.'
            )
          }
          console.log('\u2705 Found '.concat(teams.length, ' teams\n'))
          priceMap_2 = new Map()
          teamPrices.forEach(function (tp) {
            priceMap_2.set(tp.team_id.toString(), tp.current_price)
          })
          if (!(config.cleanFirst && !config.dryRun)) return [3 /*break*/, 5]
          console.log('🧹 Cleaning existing mock users...')
          return [
            4 /*yield*/,
            Promise.all([
              User_1.default.deleteMany({ clerkId: /^mock_user_/ }),
              Holding_1.default.deleteMany({ userId: /^mock_user_/ }),
              Transaction_1.default.deleteMany({ userId: /^mock_user_/ }),
              PortfolioHistory_1.default.deleteMany({ userId: /^mock_user_/ }),
            ]),
          ]
        case 4:
          deleteResult = _a.sent()
          console.log(
            '\u2705 Deleted '.concat(
              deleteResult[0].deletedCount,
              ' users and related data\n'
            )
          )
          _a.label = 5
        case 5:
          stats = {
            usersCreated: 0,
            holdingsCreated: 0,
            transactionsCreated: 0,
            portfolioSnapshotsCreated: 0,
            totalValue: 0,
            minValue: Infinity,
            maxValue: 0,
          }
          batchSize = 10
          batch = 0
          _a.label = 6
        case 6:
          if (!(batch < Math.ceil(config.numUsers / batchSize)))
            return [3 /*break*/, 16]
          batchStart = batch * batchSize
          batchEnd = Math.min(batchStart + batchSize, config.numUsers)
          console.log(
            '\n\uD83D\uDCDD Processing users '
              .concat(batchStart + 1, '-')
              .concat(batchEnd, '...')
          )
          usersData = []
          holdingsData = []
          transactionsData = []
          portfolioSnapshotsData = []
          for (i = batchStart; i < batchEnd; i++) {
            userData = generateUserData(i, teams, priceMap_2)
            usersData.push(userData.user)
            holdingsData.push.apply(holdingsData, userData.holdings)
            transactionsData.push.apply(transactionsData, userData.transactions)
            portfolioSnapshotsData.push.apply(
              portfolioSnapshotsData,
              userData.portfolioSnapshots
            )
            stats.totalValue += userData.portfolioValue
            stats.minValue = Math.min(stats.minValue, userData.portfolioValue)
            stats.maxValue = Math.max(stats.maxValue, userData.portfolioValue)
          }
          if (!!config.dryRun) return [3 /*break*/, 14]
          if (!(usersData.length > 0)) return [3 /*break*/, 8]
          return [
            4 /*yield*/,
            User_1.default.insertMany(usersData, { ordered: false }),
          ]
        case 7:
          _a.sent()
          _a.label = 8
        case 8:
          if (!(holdingsData.length > 0)) return [3 /*break*/, 10]
          return [
            4 /*yield*/,
            Holding_1.default.insertMany(holdingsData, { ordered: false }),
          ]
        case 9:
          _a.sent()
          _a.label = 10
        case 10:
          if (!(transactionsData.length > 0)) return [3 /*break*/, 12]
          return [
            4 /*yield*/,
            Transaction_1.default.insertMany(transactionsData, {
              ordered: false,
            }),
          ]
        case 11:
          _a.sent()
          _a.label = 12
        case 12:
          if (!(portfolioSnapshotsData.length > 0)) return [3 /*break*/, 14]
          return [
            4 /*yield*/,
            PortfolioHistory_1.default.insertMany(portfolioSnapshotsData, {
              ordered: false,
            }),
          ]
        case 13:
          _a.sent()
          _a.label = 14
        case 14:
          stats.usersCreated += usersData.length
          stats.holdingsCreated += holdingsData.length
          stats.transactionsCreated += transactionsData.length
          stats.portfolioSnapshotsCreated += portfolioSnapshotsData.length
          console.log('  \u2705 Batch '.concat(batch + 1, ' complete'))
          _a.label = 15
        case 15:
          batch++
          return [3 /*break*/, 6]
        case 16:
          // Print summary
          console.log('\n' + '='.repeat(60))
          console.log('📊 SUMMARY')
          console.log('='.repeat(60))
          console.log('Users created:              '.concat(stats.usersCreated))
          console.log(
            'Holdings created:           '.concat(stats.holdingsCreated)
          )
          console.log(
            'Transactions created:       '.concat(stats.transactionsCreated)
          )
          console.log(
            'Portfolio snapshots:        '.concat(
              stats.portfolioSnapshotsCreated
            )
          )
          console.log(
            'Average portfolio value:    $'.concat(
              (stats.totalValue / stats.usersCreated).toFixed(2)
            )
          )
          console.log(
            'Min portfolio value:        $'.concat(stats.minValue.toFixed(2))
          )
          console.log(
            'Max portfolio value:        $'.concat(stats.maxValue.toFixed(2))
          )
          if (config.dryRun) {
            console.log('\n⚠️  DRY RUN - No data was written to database')
          }
          console.log('\n✅ Mock user generation complete!\n')
          return [3 /*break*/, 20]
        case 17:
          error_3 = _a.sent()
          console.error('❌ Error generating mock users:', error_3)
          process.exit(1)
          return [3 /*break*/, 20]
        case 18:
          return [4 /*yield*/, mongoose_1.default.disconnect()]
        case 19:
          _a.sent()
          console.log('👋 Disconnected from MongoDB')
          return [7 /*endfinally*/]
        case 20:
          return [2 /*return*/]
      }
    })
  })
}
// Run the script
function main() {
  return __awaiter(this, void 0, void 0, function () {
    return __generator(this, function (_a) {
      switch (_a.label) {
        case 0:
          if (!config.deleteOnly) return [3 /*break*/, 2]
          return [4 /*yield*/, deleteMockUsers()]
        case 1:
          _a.sent()
          return [3 /*break*/, 6]
        case 2:
          if (!config.extendExisting) return [3 /*break*/, 4]
          return [4 /*yield*/, extendMockUsers()]
        case 3:
          _a.sent()
          return [3 /*break*/, 6]
        case 4:
          return [4 /*yield*/, generateMockUsers()]
        case 5:
          _a.sent()
          _a.label = 6
        case 6:
          return [2 /*return*/]
      }
    })
  })
}
main().catch(console.error)
