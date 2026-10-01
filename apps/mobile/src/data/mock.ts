// Placeholders for features whose backend isn't built yet. Everything else in
// the app (balances, holdings, market, leaderboard, trades) is live Supabase data.

/** Game layer — replaced when streaks / challenges / badges ship (phase 6). */
export const gameLayer = {
  streakDays: 1,
  challenge: {
    title: 'Weekly challenge',
    detail: 'Coming soon: beat 60% of traders',
    progress: 0,
  },
}

export type PrizeCategory = 'Frames' | 'Flair' | 'Effects' | 'Themes'

/**
 * Shop catalogue: cosmetic, in-app items only (owner decision 2026-10-01).
 * Names and prices are placeholders, sized against the 1,000 SC start.
 */
export const prizes: {
  id: string
  name: string
  price: number
  category: PrizeCategory
}[] = [
  {
    id: 'frame-gold',
    name: 'Gold profile frame',
    price: 150,
    category: 'Frames',
  },
  {
    id: 'frame-team',
    name: 'Team-color frame',
    price: 300,
    category: 'Frames',
  },
  {
    id: 'flair-ticker',
    name: 'Name flair: ticker tag',
    price: 100,
    category: 'Flair',
  },
  {
    id: 'flair-crown',
    name: 'Name flair: crown',
    price: 750,
    category: 'Flair',
  },
  {
    id: 'fx-confetti',
    name: 'Team-color confetti',
    price: 250,
    category: 'Effects',
  },
  {
    id: 'fx-fireworks',
    name: 'Title fireworks',
    price: 600,
    category: 'Effects',
  },
  {
    id: 'theme-midnight',
    name: 'Midnight app theme',
    price: 500,
    category: 'Themes',
  },
  {
    id: 'theme-team',
    name: 'Team-color app theme',
    price: 1200,
    category: 'Themes',
  },
]

export const badges = [
  { id: 'first-trade', name: 'First Trade', earned: false },
  { id: 'diamond-hands', name: 'Diamond Hands', earned: false },
  { id: 'streak-7', name: '7-Day Streak', earned: false },
  { id: 'top-50', name: 'Top 50', earned: false },
  { id: 'called-it', name: 'Called It', earned: false },
  { id: 'four-sports', name: 'Four Sports', earned: false },
]
