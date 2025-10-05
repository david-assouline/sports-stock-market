// lib/constants.ts
export const APP_CONFIG = {
  DEFAULT_USER_BALANCE: 10000,
  MAX_POSITION_PERCENT: 0.1, // 10% of team shares
  ITEMS_PER_PAGE: 20,
  TRANSACTION_HISTORY_LIMIT: 100,
} as const

export const GAME_STATUS = {
  SCHEDULED: 'scheduled',
  IN_PROGRESS: 'in_progress',
  COMPLETED: 'completed',
  CANCELLED: 'cancelled',
} as const

export const TRANSACTION_TYPE = {
  BUY: 'buy',
  SELL: 'sell',
  DIVIDEND: 'dividend',
  CHAMPIONSHIP: 'championship_payout',
} as const

export const ROUTES = {
  HOME: '/',
  MARKET: '/market',
  PORTFOLIO: '/portfolio',
  TRANSACTIONS: '/transactions',
  ADMIN: '/admin',
} as const
