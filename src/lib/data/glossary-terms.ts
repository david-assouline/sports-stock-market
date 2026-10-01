export type GlossaryCategory =
  | 'trading-basics'
  | 'sports-market'
  | 'portfolio-management'
  | 'risk-strategy'
  | 'platform-features'

export interface GlossaryTerm {
  slug: string
  term: string
  shortDefinition: string
  fullDefinition: string
  sportyStocksContext: string
  example: string
  relatedTerms: string[]
  category: GlossaryCategory
  faq: Array<{
    question: string
    answer: string
  }>
  seoTitle: string
  seoDescription: string
  keywords: string[]
}

export const glossaryCategories: Record<
  GlossaryCategory,
  { label: string; description: string }
> = {
  'trading-basics': {
    label: 'Trading Basics',
    description: 'Fundamental concepts every trader should know',
  },
  'sports-market': {
    label: 'Sports Market',
    description: 'Concepts specific to sports stock trading',
  },
  'portfolio-management': {
    label: 'Portfolio Management',
    description: 'Managing and optimizing your investments',
  },
  'risk-strategy': {
    label: 'Risk & Strategy',
    description: 'Risk management and trading strategies',
  },
  'platform-features': {
    label: 'Platform Features',
    description: 'Features and tools available on Sporty Stocks',
  },
}

export const glossaryTerms: GlossaryTerm[] = [
  {
    slug: 'sports-stocks',
    term: 'Sports Stocks',
    shortDefinition:
      'Tradeable shares of professional sports teams whose prices move based on championship odds.',
    fullDefinition:
      "Sports stocks are shares that represent professional sports teams in a simulated stock market. Unlike traditional stocks that represent ownership in a company, sports stocks derive their value from a team's probability of winning their league championship. When a team performs well and their championship odds improve, their stock price rises. When they lose games or face setbacks, the price falls. This creates a dynamic trading environment tied to real sports outcomes.",
    sportyStocksContext:
      'On Sporty Stocks, you can trade shares of NFL, NHL, NBA and MLB teams. Each team has a stock price calculated from real sportsbook championship odds. If a team wins their championship (Super Bowl, Stanley Cup, NBA Finals or World Series), each share pays 100 Sporty Coins (SC), play money with no cash value.',
    example:
      'If the Kansas City Chiefs have a 15% chance to win the Super Bowl, their stock might be priced around 14.25 SC per share. If they win a big game and their odds improve to 20%, the stock price rises to about 19.00 SC. Fans who bought at 14.25 SC can sell for a profit.',
    relatedTerms: [
      'sports-stock-market',
      'team-shares',
      'championship-probability',
      'stock-price',
    ],
    category: 'sports-market',
    faq: [
      {
        question: 'Are sports stocks the same as real stocks?',
        answer:
          'No. Sports stocks are part of a fantasy game and use play money. They are not real financial instruments and have no real monetary value. They are an educational and entertaining way to learn about trading concepts through sports.',
      },
      {
        question: 'How many sports stocks are available?',
        answer:
          'Sporty Stocks offers 94 sports stocks covering all 32 NFL teams, all 32 NHL teams, and all 30 NBA teams.',
      },
    ],
    seoTitle: 'What Are Sports Stocks? | Sports Stock Market Glossary',
    seoDescription:
      'Learn what sports stocks are and how they work. Trade shares of NFL, NHL, and NBA teams based on championship odds in the sports stock market.',
    keywords: [
      'sports stocks',
      'what are sports stocks',
      'sports team shares',
      'trade sports teams',
    ],
  },
  {
    slug: 'sports-stock-market',
    term: 'Sports Stock Market',
    shortDefinition:
      'A simulated stock exchange where users buy and sell shares of professional sports teams.',
    fullDefinition:
      'A sports stock market is a platform that simulates real stock market trading using professional sports teams instead of companies. Prices fluctuate based on team performance, championship odds, and trading activity. Participants buy and sell team shares with the goal of growing their portfolio value, just as they would in a traditional stock market. The concept bridges the gap between sports fandom and financial literacy.',
    sportyStocksContext:
      'Sporty Stocks is the sports stock market where you trade NFL, NHL, NBA and MLB team shares. You start with 1,000 Sporty Coins (SC), play money with no cash value, trade throughout the season, and compete on leaderboards. Prices are derived from real championship odds published by major sportsbooks.',
    example:
      'Think of the sports stock market like the NYSE, but instead of trading Apple or Tesla shares, you trade shares of the Dallas Cowboys or Boston Celtics. When the Celtics go on a winning streak, their stock price rises and traders who bought early profit.',
    relatedTerms: [
      'sports-stocks',
      'stock-price',
      'play-money-trading',
      'championship-odds',
    ],
    category: 'sports-market',
    faq: [
      {
        question: 'Is the sports stock market real?',
        answer:
          'The sports stock market is a simulated market using play money. It mirrors real market dynamics but involves no real money. It is an educational game that teaches trading concepts through sports.',
      },
      {
        question: 'How is a sports stock market different from sports betting?',
        answer:
          'In sports betting, you wager on individual game outcomes. In a sports stock market, you invest in a team for the long term based on their championship potential. You can buy and sell shares anytime, and prices change continuously based on odds. There is no real money involved on Sporty Stocks.',
      },
    ],
    seoTitle: 'What Is a Sports Stock Market? | Glossary',
    seoDescription:
      'Discover how the sports stock market works. Buy and sell shares of NFL, NHL, and NBA teams based on real championship odds. Free to play with Sporty Coins.',
    keywords: [
      'sports stock market',
      'what is sports stock market',
      'fantasy stock market',
      'sports trading platform',
    ],
  },
  {
    slug: 'championship-probability',
    term: 'Championship Probability',
    shortDefinition:
      'The statistical likelihood that a team will win their league championship, expressed as a percentage.',
    fullDefinition:
      'Championship probability is the estimated chance that a specific team will win their league championship. These probabilities are calculated by sportsbooks using sophisticated models that factor in team performance, injuries, schedule strength, historical data, and betting market activity. Probabilities constantly shift as the season progresses and new information becomes available. All team probabilities within a league add up to 100%.',
    sportyStocksContext:
      'On Sporty Stocks, championship probability is the foundation of all team stock prices. The formula is: Price = Championship Probability x 100 SC x 0.95. A team with a 10% championship probability would be priced at approximately 9.50 SC per share. If their probability increases to 15%, the price rises to about 14.25 SC.',
    example:
      'Early in the NFL season, the Buffalo Bills might have a 12% Super Bowl probability, pricing their stock at 11.40 SC. After winning 5 straight games, their probability might climb to 18%, pushing their stock to 17.10 SC. Fans who bought at 11.40 SC would see a 50% gain.',
    relatedTerms: [
      'championship-odds',
      'stock-price',
      'championship-payout',
      'sports-stocks',
    ],
    category: 'sports-market',
    faq: [
      {
        question: 'Where do championship probabilities come from?',
        answer:
          'Championship probabilities are sourced from major sportsbooks that use statistical models, historical data, and betting market activity to calculate the likelihood of each team winning their championship.',
      },
      {
        question: 'How often do championship probabilities change?',
        answer:
          'Probabilities update continuously throughout the season. Major changes typically occur after games, trades, injuries, and playoff results. On Sporty Stocks, prices update regularly to reflect the latest odds.',
      },
    ],
    seoTitle:
      'What Is Championship Probability? | Sports Stock Market Glossary',
    seoDescription:
      'Learn how championship probability determines sports stock prices. Understand the odds behind NFL, NHL, and NBA team valuations on the sports stock market.',
    keywords: [
      'championship probability',
      'championship odds',
      'team odds',
      'sports betting odds',
    ],
  },
  {
    slug: 'buy-low-sell-high',
    term: 'Buy Low, Sell High',
    shortDefinition:
      'The fundamental trading strategy of purchasing assets at a low price and selling them after the price increases.',
    fullDefinition:
      'Buy low, sell high is the most basic and widely known investment principle. The idea is straightforward: purchase an asset when its price is relatively low, then sell it after the price has risen to lock in a profit. While simple in concept, executing this strategy successfully requires research, patience, and the ability to identify undervalued assets before the broader market recognizes their potential.',
    sportyStocksContext:
      'In the sports stock market, buying low means purchasing team shares when their price drops - often after a loss or during a slump. Selling high means selling after a winning streak or improved playoff positioning has driven the price up. The key is identifying when a price drop is temporary versus when a team truly has poor championship prospects.',
    example:
      'The Golden State Warriors lose 3 games in a row and their stock drops from 8.00 SC to 5.50 SC. You believe this is a temporary slump and buy 100 shares at 5.50 SC (550 SC total). Two weeks later, they win 5 straight and the price rebounds to 9.00 SC. You sell for 900 SC, a 350 SC profit.',
    relatedTerms: [
      'value-investing',
      'momentum-trading',
      'stock-price',
      'risk-management',
    ],
    category: 'trading-basics',
    faq: [
      {
        question: 'How do I know when a stock price is low enough to buy?',
        answer:
          "Look at the team's championship probability versus their current price. If a strong team has a temporary price dip due to a losing streak but their overall championship chances remain solid, that could be a buying opportunity.",
      },
      {
        question: 'When should I sell my sports stocks?',
        answer:
          "Consider selling when a team's stock price has risen significantly and you believe the price reflects or exceeds their true championship potential. Also consider selling before elimination from playoff contention.",
      },
    ],
    seoTitle: 'Buy Low, Sell High Strategy | Sports Stock Market Glossary',
    seoDescription:
      'Master the buy low, sell high strategy for sports stock trading. Learn when to buy and sell NFL, NHL, and NBA team shares for maximum returns.',
    keywords: [
      'buy low sell high',
      'trading strategy',
      'when to buy stocks',
      'when to sell stocks',
    ],
  },
  {
    slug: 'team-shares',
    term: 'Team Shares',
    shortDefinition:
      'Individual units of ownership in a sports team stock that can be bought and sold on the market.',
    fullDefinition:
      "Team shares are the basic unit of trading in a sports stock market. Each share represents a fractional stake in a team's championship outcome. Shares have a price that fluctuates based on the team's championship probability. You can buy multiple shares of the same team, and each share is worth 100 SC if that team wins their championship. Shares can be bought and sold freely at any time at the current market price.",
    sportyStocksContext:
      'On Sporty Stocks, you can buy and sell shares of any of the 94 available teams. There is no minimum or maximum number of shares you must buy. Each share of a championship-winning team pays 100 SC. Your portfolio tracks all the shares you own across different teams.',
    example:
      'You buy 50 shares of the Philadelphia Eagles at 12.00 SC each, spending 600 SC. Each share will pay 100 SC if the Eagles win the Super Bowl. If they do win, your 50 shares pay 5,000 SC, a profit of 4,400 SC on your 600 SC.',
    relatedTerms: [
      'sports-stocks',
      'championship-payout',
      'stock-price',
      'portfolio-diversification',
    ],
    category: 'sports-market',
    faq: [
      {
        question: 'Is there a limit to how many shares I can buy?',
        answer:
          'You can buy as many shares as you can afford with your Sporty Coins balance. There is no artificial limit on the number of shares per team.',
      },
      {
        question: 'Can I own shares of multiple teams?',
        answer:
          'Yes! In fact, diversifying across multiple teams is a recommended strategy. You can own shares in as many teams as you want across NFL, NHL, and NBA.',
      },
    ],
    seoTitle: 'What Are Team Shares? | Sports Stock Market Glossary',
    seoDescription:
      'Learn about team shares in the sports stock market. Understand how to buy and sell NFL, NHL, and NBA team shares and earn championship payouts.',
    keywords: [
      'team shares',
      'sports team shares',
      'buy team shares',
      'sports stock shares',
    ],
  },
  {
    slug: 'stock-price',
    term: 'Stock Price',
    shortDefinition:
      'The current market value of one share of a team, determined by championship probability.',
    fullDefinition:
      "A stock price is the current cost to purchase one share of a particular team. In a sports stock market, prices are primarily driven by championship probability rather than supply and demand. As a team's chances of winning the championship change, their stock price adjusts accordingly. Prices can range from less than 1 SC for heavy underdogs to over 50 SC for strong favorites.",
    sportyStocksContext:
      'Stock prices on Sporty Stocks are calculated using the formula: Price = Championship Probability x 100 SC x 0.95. This means a team with a 50% championship probability would be priced at 47.50 SC. The 0.95 multiplier represents the house edge, similar to how real markets have transaction costs.',
    example:
      'The Oklahoma City Thunder have a 25% chance to win the NBA Finals. Their stock price would be 0.25 x 100 SC x 0.95 = 23.75 SC per share. If an injury to a key player drops their probability to 18%, the price adjusts to 0.18 x 100 SC x 0.95 = 17.10 SC.',
    relatedTerms: [
      'championship-probability',
      'price-history',
      'buy-low-sell-high',
      'market-volatility',
    ],
    category: 'trading-basics',
    faq: [
      {
        question: 'Why do stock prices change?',
        answer:
          'Stock prices change because championship probabilities change. When a team wins games, makes trades, or gets healthy players back, their odds improve and price rises. Losses and injuries cause prices to drop.',
      },
      {
        question: 'What is the highest a stock price can go?',
        answer:
          'The maximum theoretical price is 95 SC (100% championship probability). In practice, even strong favorites rarely exceed 50-60 SC because there is always uncertainty in sports.',
      },
    ],
    seoTitle: 'What Is Stock Price in Sports Trading? | Glossary',
    seoDescription:
      'Understand how stock prices work in the sports stock market. Learn the formula behind NFL, NHL, and NBA team stock pricing based on championship odds.',
    keywords: [
      'stock price',
      'sports stock price',
      'team stock price',
      'how stock prices work',
    ],
  },
  {
    slug: 'championship-payout',
    term: 'Championship Payout',
    shortDefinition:
      'The 100 SC per share paid to shareholders when their team wins the championship.',
    fullDefinition:
      "A championship payout is the fixed reward given to holders of a winning team's shares at the conclusion of the championship. In a sports stock market, this payout is what gives team shares their fundamental value. Since each share pays a fixed amount if the team wins, the expected value of a share is directly tied to the team's probability of winning. Shares of non-winning teams become worthless at the end of the championship.",
    sportyStocksContext:
      'On Sporty Stocks, each share pays exactly 100 Sporty Coins (SC) if the team wins the Super Bowl (NFL), Stanley Cup (NHL), NBA Finals (NBA) or World Series (MLB). This fixed payout is what determines stock prices. If you buy a team at 10 SC and they win, you collect 100 SC per share, a 10x return.',
    example:
      'You own 200 shares of the Edmonton Oilers, purchased at an average price of 5.00 SC (total cost: 1,000 SC). The Oilers win the Stanley Cup. Each of your 200 shares pays 100 SC, giving you 20,000 SC. Your profit is 19,000 SC.',
    relatedTerms: [
      'championship-probability',
      'team-shares',
      'sports-stocks',
      'stock-price',
    ],
    category: 'sports-market',
    faq: [
      {
        question: 'What happens to shares of teams that do not win?',
        answer:
          'Shares of teams that do not win the championship become worthless at the end of the season. However, you can sell these shares anytime before the season ends to recover some of your investment.',
      },
      {
        question: 'When does the championship payout happen?',
        answer:
          'The payout happens automatically when a team wins their championship. For NFL it is the Super Bowl, for NHL it is the Stanley Cup, and for NBA it is the NBA Finals.',
      },
    ],
    seoTitle: 'Championship Payout Explained | Sports Stock Market Glossary',
    seoDescription:
      'Learn how championship payouts work in the sports stock market. Collect 100 SC per share when your team wins the championship.',
    keywords: [
      'championship payout',
      'stock payout',
      'sports stock payout',
      'team wins payout',
    ],
  },
  {
    slug: 'portfolio-diversification',
    term: 'Portfolio Diversification',
    shortDefinition:
      'Spreading investments across multiple teams and sports to reduce risk and improve returns.',
    fullDefinition:
      'Portfolio diversification is the practice of spreading your investments across multiple assets to reduce risk. The core principle is that not all assets move in the same direction at the same time. By owning a variety of investments, poor performance in one area can be offset by strong performance in another. This is one of the most important concepts in investing and applies equally to sports stock trading.',
    sportyStocksContext:
      'In Sporty Stocks, diversification means owning shares across multiple teams and leagues. Instead of putting all 1,000 SC into one team, spread it across 5-10 teams from different sports. This way, if one team gets eliminated, your entire portfolio does not collapse.',
    example:
      'Instead of putting all 1,000 SC on the Los Angeles Lakers, you split it: 200 SC in Lakers (NBA), 200 SC in Chiefs (NFL), 200 SC in Panthers (NHL), 200 SC in Celtics (NBA), and 200 SC in Bills (NFL). If the Lakers get eliminated, you only lose a portion of your portfolio while the other teams may still be in contention.',
    relatedTerms: [
      'risk-management',
      'team-shares',
      'portfolio-rebalancing',
      'value-investing',
    ],
    category: 'portfolio-management',
    faq: [
      {
        question: 'How many teams should I invest in?',
        answer:
          'A good starting point is 5-10 teams across multiple sports. This provides enough diversification to protect against any single team failing while still allowing meaningful exposure to potential winners.',
      },
      {
        question: 'Should I diversify across different sports?',
        answer:
          "Yes. Owning teams from NFL, NHL, and NBA means your portfolio is not dependent on a single sport's outcomes. Different sports have different seasons, providing staggered opportunities.",
      },
    ],
    seoTitle: 'Portfolio Diversification in Sports Trading | Glossary',
    seoDescription:
      'Learn how to diversify your sports stock portfolio. Spread risk across NFL, NHL, and NBA teams for better returns in the sports stock market.',
    keywords: [
      'portfolio diversification',
      'diversify portfolio',
      'risk management investing',
      'sports trading strategy',
    ],
  },
  {
    slug: 'play-money-trading',
    term: 'Play Money Trading (Sporty Coins)',
    shortDefinition:
      'Trading with play money like Sporty Coins instead of real money, so you can practice and learn risk-free.',
    fullDefinition:
      'Play money trading, also known as paper trading or simulated trading, uses play money to practice trading strategies without financial risk. It provides a realistic trading experience where you can learn market mechanics, test strategies, make mistakes, and build confidence before ever risking real capital. Studies show that paper trading is one of the most effective ways for beginners to learn investing fundamentals.',
    sportyStocksContext:
      'Sporty Stocks runs on Sporty Coins (SC), play money with no cash value. Every new player starts with 1,000 SC. There are no deposits, no withdrawals and no credit card required, which keeps it safe for all ages, including teenagers learning about markets.',
    example:
      'You get the Sporty Stocks app and start with 1,000 SC. You put 500 SC into various NFL teams before the season starts. Some picks do well, others do not. You learn from your mistakes without risking anything real, then apply those lessons next season.',
    relatedTerms: [
      'paper-trading',
      'stock-market-simulator',
      'sports-stock-market',
      'virtual-trading',
    ],
    category: 'platform-features',
    faq: [
      {
        question: 'Can I convert Sporty Coins to real money?',
        answer:
          'No. Sporty Coins are play money with no cash value. There is no way to deposit, withdraw, or convert them into real money. This is by design to keep the game safe and accessible.',
      },
      {
        question: 'Do I need a credit card to start?',
        answer:
          'No. Getting started is free and requires no credit card or payment information. You start with 1,000 Sporty Coins as soon as you join.',
      },
    ],
    seoTitle: 'What Is Play Money Trading? Sporty Coins Explained | Glossary',
    seoDescription:
      'Discover play money trading and learn to invest risk-free. Back NFL, NHL, NBA and MLB teams with 1,000 Sporty Coins, play money with no cash value.',
    keywords: [
      'play money trading',
      'virtual trading',
      'paper trading',
      'simulated trading',
      'practice trading',
    ],
  },
  {
    slug: 'sports-betting-vs-sports-stocks',
    term: 'Sports Betting vs Sports Stocks',
    shortDefinition:
      'Two different approaches to engaging with sports outcomes: wagering on individual games vs investing in team championship potential.',
    fullDefinition:
      'Sports betting and sports stock trading are fundamentally different activities. Sports betting involves wagering real money on specific game outcomes (point spreads, moneylines, over/unders) with results determined within hours. Sports stock trading involves building a portfolio of team shares based on season-long championship potential, with the ability to buy and sell at any time. Sports stocks reward long-term analysis and portfolio management, while sports betting is event-driven.',
    sportyStocksContext:
      'Sporty Stocks is explicitly not sports betting. It uses Sporty Coins, play money with no cash value, involves no real financial transactions, and focuses on season-long championship outcomes rather than individual games. It is designed as an educational game that teaches investing concepts through a familiar sports lens.',
    example:
      'Sports betting: You stake real money that the Packers will beat the Bears on Sunday. You win or lose on that single game. Sports stocks: You buy Packers shares at 8.00 SC, hold them for weeks as the team wins games, and sell at 12.00 SC for a 50% return, no single game decides it.',
    relatedTerms: [
      'sports-stock-market',
      'play-money-trading',
      'championship-odds',
      'sports-stocks',
    ],
    category: 'sports-market',
    faq: [
      {
        question: 'Is Sporty Stocks a form of gambling?',
        answer:
          'No. Sporty Stocks is a free fantasy game that uses only Sporty Coins, play money with no cash value. There are no real money transactions, no deposits, and no withdrawals. It is an educational simulation, not gambling.',
      },
      {
        question:
          'Can I use Sporty Stocks to practice before real sports betting?',
        answer:
          'While Sporty Stocks teaches market analysis concepts, it is not designed as a sports betting training tool. The focus is on long-term championship investing rather than individual game outcomes.',
      },
    ],
    seoTitle: 'Sports Betting vs Sports Stocks: Key Differences | Glossary',
    seoDescription:
      'Understand the differences between sports betting and sports stock trading. Learn why sports stocks are a safer, educational alternative.',
    keywords: [
      'sports betting vs sports stocks',
      'sports stocks vs betting',
      'fantasy sports vs betting',
      'sports investing',
    ],
  },
  {
    slug: 'virtual-trading',
    term: 'Simulated Trading',
    shortDefinition:
      'Practice trading with play money in a market that mirrors real market mechanics.',
    fullDefinition:
      'Simulated trading (also called virtual trading) replicates real market conditions using play money. It allows users to execute trades, build portfolios, and track performance in a realistic environment without financial risk. Simulated trading platforms maintain real-time or near-real-time pricing and use the same order types and market mechanics as real exchanges.',
    sportyStocksContext:
      'Sporty Stocks is a simulated market for sports team shares. Prices move based on real sportsbook odds, trades execute instantly, and your portfolio is tracked with full performance history. The difference from a real market: you play with Sporty Coins, which have no cash value.',
    example:
      'You buy 100 shares of the Miami Heat at 7.50 SC per share. The order executes immediately, 750 SC is deducted from your balance, and the shares appear in your portfolio. You can sell them anytime at the current market price.',
    relatedTerms: [
      'play-money-trading',
      'paper-trading',
      'stock-market-simulator',
      'sports-stock-market',
    ],
    category: 'trading-basics',
    faq: [
      {
        question: 'Is simulated trading effective for learning?',
        answer:
          'Yes. Research shows that simulated trading helps develop decision-making skills, market intuition, and risk awareness. The key is to treat play money seriously and make informed decisions as you would with real capital.',
      },
    ],
    seoTitle: 'What Is Simulated Trading? | Sports Stock Market Glossary',
    seoDescription:
      'Learn how simulated trading lets you practice risk-free. Back NFL, NHL, NBA and MLB teams with Sporty Coins on Sporty Stocks.',
    keywords: [
      'virtual trading',
      'simulated trading',
      'practice investing',
      'virtual stock market',
    ],
  },
  {
    slug: 'sporty-trader',
    term: 'Sporty Trader',
    shortDefinition:
      'A user who actively trades sports team shares on the sports stock market.',
    fullDefinition:
      'A sporty trader is someone who participates in sports stock trading, buying and selling shares of professional sports teams based on their analysis of championship probabilities, team performance, and market trends. Sporty traders combine sports knowledge with trading skills to build profitable portfolios. The best sporty traders understand both the sports landscape and basic investment principles.',
    sportyStocksContext:
      'On Sporty Stocks, every user is a sporty trader. You can track your performance, compete on leaderboards against other sporty traders, view public portfolios, and build your reputation as a top trader. The platform rewards active, informed trading.',
    example:
      "A sporty trader follows NFL news closely and notices that a team's star quarterback has returned from injury. Before the market fully adjusts, they buy shares at a discount. When the team starts winning and the price rises, they sell for a profit. This informed, active approach defines a successful sporty trader.",
    relatedTerms: [
      'sports-stock-market',
      'sports-stocks',
      'leaderboard-ranking',
      'play-money-trading',
    ],
    category: 'platform-features',
    faq: [
      {
        question: 'How do I become a top sporty trader?',
        answer:
          'Successful sporty traders combine sports knowledge with trading discipline. Stay informed about team news, diversify your portfolio, avoid emotional decisions, and aim for consistent returns rather than big gambles.',
      },
    ],
    seoTitle: 'What Is a Sporty Trader? | Sports Stock Market Glossary',
    seoDescription:
      'Become a sporty trader on the sports stock market. Learn how to trade NFL, NHL, and NBA team shares and climb the leaderboards.',
    keywords: [
      'sporty trader',
      'sporty trader nhl',
      'sports trader',
      'sporty trades',
    ],
  },
  {
    slug: 'bull-market',
    term: 'Bull Market',
    shortDefinition:
      'A market condition where prices are generally rising or expected to rise.',
    fullDefinition:
      "A bull market describes a prolonged period of rising prices and optimistic sentiment. In traditional finance, a bull market is typically defined as a 20% or greater rise from recent lows. The term comes from the upward thrust of a bull's horns. In bull markets, investor confidence is high, and buying activity drives prices higher. Bull markets can apply to the overall market or to individual stocks.",
    sportyStocksContext:
      'In sports stock trading, a bull market for a team occurs when their stock price is on a sustained upward trend. This typically happens during a winning streak, strong playoff push, or when a team acquires a key player. A market-wide bull trend might happen as playoffs approach and top contenders see their odds improve.',
    example:
      'The NHL season enters the final month and the Carolina Hurricanes are on a 10-game winning streak. Their stock has risen from 4.00 SC to 11.00 SC over six weeks. This sustained rise represents a bull market for Hurricanes stock. Other playoff-bound teams may experience similar bull trends simultaneously.',
    relatedTerms: [
      'bear-market',
      'momentum-trading',
      'stock-price',
      'market-volatility',
    ],
    category: 'trading-basics',
    faq: [
      {
        question: 'Should I buy during a bull market?',
        answer:
          'Buying during a bull market can be profitable if the trend continues, but be cautious of buying at the peak. Look at whether the price increase is supported by improving championship odds or if it might be overextended.',
      },
    ],
    seoTitle: 'What Is a Bull Market? | Sports Stock Market Glossary',
    seoDescription:
      'Learn what a bull market means in sports stock trading. Understand rising price trends for NFL, NHL, and NBA team stocks.',
    keywords: [
      'bull market',
      'rising stock prices',
      'market trends',
      'bull run stocks',
    ],
  },
  {
    slug: 'bear-market',
    term: 'Bear Market',
    shortDefinition:
      'A market condition where prices are generally falling or expected to fall.',
    fullDefinition:
      "A bear market describes a prolonged period of declining prices and pessimistic sentiment. In traditional finance, a bear market is defined as a 20% or greater decline from recent highs. The term comes from the downward swipe of a bear's paw. During bear markets, selling pressure exceeds buying interest, and investors become cautious. Bear markets can present buying opportunities for those willing to buy undervalued assets.",
    sportyStocksContext:
      'A bear market for a team stock happens when their price drops consistently due to losing games, injuries, or fading playoff hopes. This can be an opportunity to buy undervalued teams if you believe their decline is temporary and they will bounce back.',
    example:
      'The Denver Nuggets lose their star player to injury and drop 8 of their next 10 games. Their stock falls from 15.00 SC to 6.00 SC, a clear bear market for Nuggets stock. Savvy traders might see this as a buying opportunity if they expect the player to return and the team to recover.',
    relatedTerms: [
      'bull-market',
      'buy-low-sell-high',
      'value-investing',
      'market-volatility',
    ],
    category: 'trading-basics',
    faq: [
      {
        question: 'Is a bear market always bad?',
        answer:
          "Not necessarily. Bear markets create buying opportunities for patient investors. If a team's stock drops below its true value due to temporary factors, buying during the bear market can lead to significant gains when the team recovers.",
      },
    ],
    seoTitle: 'What Is a Bear Market? | Sports Stock Market Glossary',
    seoDescription:
      'Learn what a bear market means in sports stock trading. Understand falling price trends and buying opportunities for team stocks.',
    keywords: [
      'bear market',
      'falling stock prices',
      'market decline',
      'bear market opportunities',
    ],
  },
  {
    slug: 'risk-management',
    term: 'Risk Management',
    shortDefinition:
      'Strategies and techniques used to minimize potential losses while maximizing returns.',
    fullDefinition:
      'Risk management is the process of identifying, analyzing, and mitigating potential investment losses. Key risk management strategies include diversification, position sizing (limiting how much you invest in any single asset), setting stop-loss points, and keeping some of your balance in reserve. Effective risk management does not eliminate risk entirely but keeps potential losses within acceptable boundaries.',
    sportyStocksContext:
      'In Sporty Stocks, risk management means not putting all your Sporty Coins into one team, monitoring your portfolio regularly, and being willing to sell losing positions before they get worse. Since team stocks can become worthless if a team is eliminated, managing your exposure to any single team is crucial.',
    example:
      'You have 1,000 SC. Poor risk management: putting 800 SC into one team. Good risk management: spreading 1,000 SC across 8 teams (125 SC each) from different sports, ensuring no single elimination devastates your portfolio.',
    relatedTerms: [
      'portfolio-diversification',
      'portfolio-rebalancing',
      'underdog-investing',
      'value-investing',
    ],
    category: 'risk-strategy',
    faq: [
      {
        question: 'What is the biggest risk in sports stock trading?',
        answer:
          'The biggest risk is concentration - putting too much into one team that gets eliminated. Diversification across multiple teams and sports is the primary defense against this risk.',
      },
    ],
    seoTitle: 'Risk Management in Sports Trading | Glossary',
    seoDescription:
      'Learn risk management strategies for the sports stock market. Protect your portfolio while trading NFL, NHL, and NBA team shares.',
    keywords: [
      'risk management',
      'trading risk',
      'investment risk',
      'portfolio risk management',
    ],
  },
  {
    slug: 'momentum-trading',
    term: 'Momentum Trading',
    shortDefinition:
      'A strategy that involves buying assets that are trending upward and selling those trending downward.',
    fullDefinition:
      'Momentum trading is a strategy based on the idea that assets that have been rising tend to continue rising, and those falling tend to continue falling. Momentum traders ride existing trends rather than trying to predict reversals. They buy stocks showing upward price movement and sell (or avoid) stocks in decline. This strategy works because trends often persist due to underlying fundamental changes or market psychology.',
    sportyStocksContext:
      'In sports stock trading, momentum trading means buying teams that are on winning streaks and seeing their prices rise. A team that wins 5 games in a row typically sees continued price appreciation as their championship odds keep improving. The risk is that the momentum can reverse suddenly with an unexpected loss or injury.',
    example:
      'The Toronto Maple Leafs win 7 straight games and their stock rises from 5.00 SC to 9.00 SC. A momentum trader buys at 9.00 SC, expecting the winning trend to continue. Over the next two weeks, the Leafs keep winning and the stock reaches 13.00 SC. The trader sells for a 44% profit.',
    relatedTerms: [
      'bull-market',
      'buy-low-sell-high',
      'value-investing',
      'market-volatility',
    ],
    category: 'risk-strategy',
    faq: [
      {
        question: 'When does momentum trading fail?',
        answer:
          'Momentum trading fails when a trend suddenly reverses. In sports, this can happen due to injuries, unexpected losses, or playoff elimination. Always use risk management alongside momentum strategies.',
      },
    ],
    seoTitle: 'Momentum Trading Strategy | Sports Stock Market Glossary',
    seoDescription:
      'Learn the momentum trading strategy for sports stocks. Buy teams on winning streaks and ride the trend for profits in the sports stock market.',
    keywords: [
      'momentum trading',
      'trend trading',
      'momentum strategy',
      'trading momentum',
    ],
  },
  {
    slug: 'value-investing',
    term: 'Value Investing',
    shortDefinition:
      'A strategy focused on buying undervalued assets that are priced below their true worth.',
    fullDefinition:
      'Value investing is a strategy pioneered by Benjamin Graham and popularized by Warren Buffett. The core principle is buying assets that are trading below their intrinsic value. Value investors believe the market sometimes misprices assets due to short-term sentiment, creating opportunities for patient investors who can identify the gap between current price and true worth. In sports stock trading, this means finding teams whose stock price underestimates their actual championship potential.',
    sportyStocksContext:
      'Value investing on Sporty Stocks means finding teams where the stock price is lower than you believe their championship probability warrants. This often happens after temporary setbacks like a key player injury, a short losing streak, or early-season struggles for a talented team.',
    example:
      'The Milwaukee Bucks lose their first 3 games due to a tough schedule. Their stock drops to 4.50 SC, but you know they have a championship-caliber roster. You buy 200 shares at 4.50 SC. As the team finds its rhythm and starts winning, the stock recovers to 10.00 SC. Your 900 SC position is now worth 2,000 SC.',
    relatedTerms: [
      'buy-low-sell-high',
      'underdog-investing',
      'risk-management',
      'stock-price',
    ],
    category: 'risk-strategy',
    faq: [
      {
        question: 'How do I find undervalued teams?',
        answer:
          'Look for teams with strong rosters whose stock dropped due to temporary factors (injuries, tough schedule, early-season slumps). Compare their current price to their talent level and remaining schedule.',
      },
    ],
    seoTitle: 'Value Investing in Sports Stocks | Glossary',
    seoDescription:
      'Learn value investing for the sports stock market. Find undervalued NFL, NHL, and NBA team shares and buy before the market catches up.',
    keywords: [
      'value investing',
      'undervalued stocks',
      'value strategy',
      'investing fundamentals',
    ],
  },
  {
    slug: 'underdog-investing',
    term: 'Underdog Investing',
    shortDefinition:
      'Buying shares of teams with low championship odds that offer high potential returns if they win.',
    fullDefinition:
      'Underdog investing is a high-risk, high-reward strategy focused on purchasing shares of teams with low championship probability. Since stock prices are tied to odds, underdogs have cheap share prices. If an underdog defies expectations and wins the championship, the 100 SC payout per share is an enormous return on a small stake. The trade-off is that most underdogs will not win, making this strategy risky without proper diversification.',
    sportyStocksContext:
      'On Sporty Stocks, an underdog might have a 2-3% championship probability, pricing their stock at just 1.90-2.85 SC per share. If that team pulls off a Cinderella run and wins the championship, each 1.90 SC share pays 100 SC, a return of over 50x.',
    example:
      'You buy 500 shares of a longshot NHL team at 2.00 SC each (1,000 SC total). If they win the Stanley Cup, you receive 50,000 SC (500 x 100 SC). Even buying a small position in several underdogs gives you a chance at a massive payout.',
    relatedTerms: [
      'championship-payout',
      'risk-management',
      'portfolio-diversification',
      'value-investing',
    ],
    category: 'risk-strategy',
    faq: [
      {
        question: 'How much should I invest in underdogs?',
        answer:
          'A common approach is to allocate 10-20% of your portfolio to underdog bets while keeping 80-90% in more likely contenders. This gives you exposure to big payouts without risking your whole portfolio.',
      },
    ],
    seoTitle: 'Underdog Investing Strategy | Sports Stock Market Glossary',
    seoDescription:
      'Learn about underdog investing in the sports stock market. Buy cheap team shares for massive potential returns when longshots win championships.',
    keywords: [
      'underdog investing',
      'longshot investing',
      'high risk high reward',
      'underdog sports stocks',
    ],
  },
  {
    slug: 'championship-odds',
    term: 'Championship Odds',
    shortDefinition:
      "Betting market odds that indicate a team's probability of winning their league championship.",
    fullDefinition:
      "Championship odds are the betting lines set by sportsbooks that reflect each team's estimated probability of winning their league championship. Odds are typically expressed as moneyline odds (e.g., +500, +2000) or as implied probability percentages. These odds are constantly updated based on game results, injuries, trades, and betting volume. Championship odds are the raw input used to calculate sports stock prices.",
    sportyStocksContext:
      'Sporty Stocks converts championship odds from major sportsbooks into stock prices. When odds shorten (team becomes more likely to win), the stock price increases. When odds lengthen (team becomes less likely), the price decreases. Prices update regularly to reflect the latest odds.',
    example:
      'A team has Super Bowl odds of +1000 (implied probability: ~9.1%). Their stock would be priced around 8.65 SC. If they win several games and odds improve to +500 (implied probability: ~16.7%), the stock rises to about 15.85 SC.',
    relatedTerms: [
      'championship-probability',
      'stock-price',
      'sports-stocks',
      'sports-betting-vs-sports-stocks',
    ],
    category: 'sports-market',
    faq: [
      {
        question: 'Where do championship odds come from?',
        answer:
          'Championship odds are published by licensed sportsbooks such as DraftKings, FanDuel, and BetMGM. They use statistical models and betting market activity to set and adjust odds throughout the season.',
      },
    ],
    seoTitle: 'What Are Championship Odds? | Sports Stock Market Glossary',
    seoDescription:
      'Learn how championship odds work and drive sports stock prices. Understand NFL Super Bowl, NHL Stanley Cup, and NBA Finals odds.',
    keywords: [
      'championship odds',
      'sports odds',
      'betting odds explained',
      'Super Bowl odds',
      'Stanley Cup odds',
    ],
  },
  {
    slug: 'price-history',
    term: 'Price History',
    shortDefinition:
      "A historical record of a stock's price changes over time, typically displayed as a chart.",
    fullDefinition:
      "Price history is the chronological record of how an asset's price has changed over time. Displayed as line charts or candlestick charts, price history helps traders identify trends, patterns, and potential entry and exit points. Analyzing price history is a core component of technical analysis and helps traders make informed decisions about future price movements.",
    sportyStocksContext:
      'Each team on Sporty Stocks has a price history chart showing how their stock price has changed throughout the season. You can view price history to understand trends, identify buying opportunities, and track your investment performance over time.',
    example:
      'Looking at the price history chart for the New York Rangers, you notice their stock has bounced between 6.00 SC and 8.00 SC all season. When it dips to 6.00 SC again, you buy, expecting it to return to 8.00 SC. This pattern-based trading is informed by price history.',
    relatedTerms: [
      'stock-price',
      'market-volatility',
      'momentum-trading',
      'buy-low-sell-high',
    ],
    category: 'trading-basics',
    faq: [
      {
        question: 'How far back does price history go?',
        answer:
          'Price history on Sporty Stocks tracks from the beginning of each season. You can view the full season trend for any team to understand how their stock has performed.',
      },
    ],
    seoTitle: 'Price History in Sports Trading | Glossary',
    seoDescription:
      'Learn how to read price history charts for sports stocks. Analyze NFL, NHL, and NBA team stock trends to make smarter trades.',
    keywords: [
      'price history',
      'stock price history',
      'price chart',
      'trading charts',
    ],
  },
  {
    slug: 'paper-trading',
    term: 'Paper Trading',
    shortDefinition:
      'Practicing investment strategies using simulated trades without risking real money.',
    fullDefinition:
      'Paper trading is the practice of simulating trades to test strategies and build skills without financial risk. The term originates from the days when aspiring traders would write trades on paper to track hypothetical results. Modern paper trading uses digital platforms that simulate real market conditions. It is recommended for beginners, strategy testing, and learning new markets.',
    sportyStocksContext:
      'Sporty Stocks is essentially a paper trading platform for sports. All trades use Sporty Coins, play money with no cash value, giving you authentic market experience without risk. The advantage over traditional paper trading is that sports stocks are fun and engaging, keeping you motivated to learn.',
    example:
      'Before the NFL season, you want to test whether buying teams after their first loss is a profitable strategy. On Sporty Stocks, you can test this with play money all season long. If the strategy works, you have data to support it. If not, you learned without losing anything.',
    relatedTerms: [
      'play-money-trading',
      'virtual-trading',
      'stock-market-simulator',
      'risk-management',
    ],
    category: 'trading-basics',
    faq: [
      {
        question: 'Is paper trading the same as demo trading?',
        answer:
          'Yes. Paper trading, demo trading, virtual trading, and simulated trading all refer to the same concept: practicing trades with fake money in a realistic market environment.',
      },
    ],
    seoTitle: 'What Is Paper Trading? | Sports Stock Market Glossary',
    seoDescription:
      'Learn about paper trading and how it helps you practice investing. Trade sports stocks risk-free with Sporty Coins on Sporty Stocks.',
    keywords: [
      'paper trading',
      'practice trading',
      'simulated trading',
      'demo trading',
    ],
  },
  {
    slug: 'stock-market-simulator',
    term: 'Stock Market Simulator',
    shortDefinition:
      'A platform that replicates real stock market conditions for educational and practice purposes.',
    fullDefinition:
      'A stock market simulator is a tool or platform that mimics real market conditions, allowing users to practice buying and selling assets without financial risk. Simulators typically use real-time or delayed pricing data, execute simulated trades, and track portfolio performance. They are popular in educational settings and among new investors who want to develop skills before investing real money.',
    sportyStocksContext:
      'Sporty Stocks functions as a stock market simulator specifically for sports teams. It uses real championship odds for pricing, executes trades instantly, tracks portfolio performance, and includes competitive elements like leaderboards. It combines the educational value of a traditional stock simulator with the excitement of sports.',
    example:
      'A high school economics teacher assigns students to use Sporty Stocks as a stock market simulator. Students start with 1,000 Sporty Coins, make trades throughout the semester, and write reports analyzing their portfolio performance. They learn market concepts through hands-on experience.',
    relatedTerms: [
      'virtual-trading',
      'paper-trading',
      'play-money-trading',
      'sports-stock-market',
    ],
    category: 'platform-features',
    faq: [
      {
        question: 'How is Sporty Stocks different from other stock simulators?',
        answer:
          'Sporty Stocks uses sports teams instead of companies, making it more engaging and accessible. Prices are based on championship odds rather than earnings reports, and the competitive leaderboard adds a social element not found in traditional simulators.',
      },
    ],
    seoTitle: 'Sports Stock Market Simulator | Glossary',
    seoDescription:
      'Discover the best sports stock market simulator. Practice with NFL, NHL, NBA and MLB team shares using Sporty Coins. Perfect for students and beginners.',
    keywords: [
      'stock market simulator',
      'stock simulator',
      'trading simulator',
      'investment simulator',
    ],
  },
  {
    slug: 'market-volatility',
    term: 'Market Volatility',
    shortDefinition:
      'The degree of rapid and unpredictable price changes in a market or individual stock.',
    fullDefinition:
      'Market volatility measures how much and how quickly prices fluctuate. High volatility means prices are changing rapidly and unpredictably, while low volatility indicates stable, gradual price movements. Volatility can be caused by major news events, earnings surprises, or in sports markets, by game results, injuries, and trades. While volatility creates risk, it also creates trading opportunities.',
    sportyStocksContext:
      'Sports stock prices tend to be most volatile during and immediately after games, when results directly impact championship odds. Playoff-time creates especially high volatility as stakes increase and single games can dramatically shift odds. Injury announcements also cause sudden price swings.',
    example:
      'During the NFL playoffs, the Kansas City Chiefs lose an upset game. Their stock drops 25% in one day from 30.00 SC to 22.50 SC. This is high volatility. During the offseason, prices barely move from day to day - that is low volatility.',
    relatedTerms: [
      'risk-management',
      'bull-market',
      'bear-market',
      'price-history',
    ],
    category: 'trading-basics',
    faq: [
      {
        question: 'Is high volatility good or bad?',
        answer:
          'It depends on your strategy. High volatility creates more opportunities for active traders to profit from price swings, but it also increases risk. Long-term investors may prefer low-volatility holdings.',
      },
    ],
    seoTitle: 'What Is Market Volatility? | Sports Stock Market Glossary',
    seoDescription:
      'Understand market volatility in sports stock trading. Learn how game results and news create price swings for NFL, NHL, and NBA team stocks.',
    keywords: [
      'market volatility',
      'stock volatility',
      'price volatility',
      'volatile stocks',
    ],
  },
  {
    slug: 'portfolio-rebalancing',
    term: 'Portfolio Rebalancing',
    shortDefinition:
      'Adjusting your portfolio by buying and selling shares to maintain your desired allocation strategy.',
    fullDefinition:
      'Portfolio rebalancing is the process of realigning your portfolio holdings to match your target allocation. Over time, as some investments outperform and others underperform, your portfolio drifts from its original balance. Rebalancing involves selling some winners and buying more of the underperformers to restore your intended mix. This disciplined approach prevents overconcentration and maintains your risk profile.',
    sportyStocksContext:
      'On Sporty Stocks, rebalancing might mean selling some shares of a team that has risen significantly and using the proceeds to buy shares of teams you are underweight in. As the season progresses and championship pictures change, regular rebalancing helps maintain a well-diversified portfolio.',
    example:
      'You started with equal positions in 5 teams. After a month, one team doubled in price and now represents 30% of your portfolio instead of 20%. Rebalancing means selling some of that team and spreading the proceeds to maintain roughly equal positions.',
    relatedTerms: [
      'portfolio-diversification',
      'risk-management',
      'team-shares',
      'buy-low-sell-high',
    ],
    category: 'portfolio-management',
    faq: [
      {
        question: 'How often should I rebalance my sports stock portfolio?',
        answer:
          'Consider rebalancing weekly or after major events (playoff eliminations, key injuries). In sports, circumstances change quickly, so more frequent rebalancing may be appropriate compared to traditional investing.',
      },
    ],
    seoTitle: 'Portfolio Rebalancing | Sports Stock Market Glossary',
    seoDescription:
      'Learn when and how to rebalance your sports stock portfolio. Keep your NFL, NHL, and NBA team investments aligned with your trading strategy.',
    keywords: [
      'portfolio rebalancing',
      'rebalance portfolio',
      'portfolio management',
      'investment allocation',
    ],
  },
  {
    slug: 'leaderboard-ranking',
    term: 'Leaderboard Ranking',
    shortDefinition:
      'A competitive ranking system that tracks and compares trader performance based on portfolio value.',
    fullDefinition:
      'A leaderboard ranking is a competitive scoreboard that orders participants by their investment performance. Leaderboards add a social and competitive element to trading, motivating participants to improve their strategies. Rankings may cover different time periods (weekly, monthly, all-time) to highlight both consistent performers and rising stars.',
    sportyStocksContext:
      'Sporty Stocks features leaderboards that rank all traders by total portfolio value. You can compete on weekly, monthly, and all-time leaderboards. Your ranking reflects how well your trading decisions have grown your starting 1,000 Sporty Coins compared to other players.',
    example:
      'You started with 1,000 SC and through smart trading, your portfolio is now worth 1,850 SC. This places you in the top 50 on the monthly leaderboard. Other traders can see your ranking and even view your public portfolio to learn from your strategy.',
    relatedTerms: [
      'sporty-trader',
      'sports-stock-market',
      'portfolio-diversification',
      'play-money-trading',
    ],
    category: 'platform-features',
    faq: [
      {
        question: 'How is the leaderboard calculated?',
        answer:
          'The leaderboard ranks traders by total portfolio value (Sporty Coins balance plus the current market value of all held shares). Rankings update as prices change throughout the day.',
      },
    ],
    seoTitle: 'Leaderboard Rankings | Sports Stock Market Glossary',
    seoDescription:
      'Compete on the sports stock market leaderboard. See how your trading performance compares to other fans across weekly and all-time rankings.',
    keywords: [
      'leaderboard ranking',
      'trading leaderboard',
      'sports trading rankings',
      'top traders',
    ],
  },
  {
    slug: 'fantasy-trading',
    term: 'Fantasy Trading',
    shortDefinition:
      'A form of simulated trading where participants build play-money portfolios and compete for rankings.',
    fullDefinition:
      'Fantasy trading combines elements of fantasy sports with stock market investing. Participants build play-money portfolios by selecting assets (stocks, teams, or other instruments) and compete against others based on portfolio performance. Unlike traditional fantasy sports which focus on individual player statistics, fantasy trading focuses on portfolio management, market timing, and investment strategy.',
    sportyStocksContext:
      'Sporty Stocks is a fantasy trading platform where the assets are sports team shares. You compete against other traders by building the most profitable portfolio of NFL, NHL, and NBA team shares. The combination of fantasy sports engagement with investment skill creates a unique gaming experience.',
    example:
      'You and your friends all join Sporty Stocks at the start of the NFL season. Each of you starts with 1,000 SC and builds a portfolio of team shares. Throughout the season, you trade based on your sports knowledge and market insights. At the end, whoever grew their portfolio the most wins bragging rights.',
    relatedTerms: [
      'sports-stock-market',
      'play-money-trading',
      'leaderboard-ranking',
      'sporty-trader',
    ],
    category: 'sports-market',
    faq: [
      {
        question:
          'How is fantasy trading different from regular fantasy sports?',
        answer:
          'Fantasy sports focus on picking individual players based on weekly stats. Fantasy trading focuses on buying and selling team shares based on championship potential, teaching real investment concepts like portfolio management and risk assessment.',
      },
    ],
    seoTitle: 'What Is Fantasy Trading? | Sports Stock Market Glossary',
    seoDescription:
      'Discover fantasy trading and how it combines sports and investing. Build a portfolio of team shares and compete on the sports stock market.',
    keywords: [
      'fantasy trading',
      'fantasy stock market',
      'fantasy sports trading',
      'simulated investing',
    ],
  },
]

export function getGlossaryTermBySlug(slug: string): GlossaryTerm | undefined {
  return glossaryTerms.find((term) => term.slug === slug)
}

export function getGlossaryTermsByCategory(
  category: GlossaryCategory
): GlossaryTerm[] {
  return glossaryTerms.filter((term) => term.category === category)
}
