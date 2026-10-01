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

export type PrizeCategory = 'Digital' | 'Merch' | 'Experiences'

/** Placeholder prizes and prices — final catalogue TBD by the business. */
export const prizes: {
  id: string
  name: string
  price: number
  category: PrizeCategory
}[] = [
  { id: 'frame', name: 'Profile frame', price: 150, category: 'Digital' },
  { id: 'stickers', name: 'Sticker pack', price: 500, category: 'Merch' },
  { id: 'cap', name: 'Sporty Stocks cap', price: 2000, category: 'Merch' },
  { id: 'giftcard', name: 'Gift card', price: 3500, category: 'Experiences' },
  { id: 'jersey', name: 'Team jersey', price: 7500, category: 'Merch' },
  {
    id: 'tickets',
    name: '2 game tickets',
    price: 15000,
    category: 'Experiences',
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
