import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion'

interface FAQItem {
  question: string
  answer: string
}

const faqData: FAQItem[] = [
  {
    question: 'How do I buy team shares?',
    answer:
      'Purchase shares of NFL, NHL, and NBA teams you believe will perform well. Simply browse the market, select a team, choose how many shares you want to buy, and confirm your order. Prices are based on real championship odds from sportsbooks.',
  },
  {
    question: 'Can I trade shares anytime?',
    answer:
      "Yes! Buy and sell shares throughout the season at current market prices. There are no lock-in periods or restrictions. Trade as frequently as you want and profit from price movements as team performance changes. It's your portfolio, you're in control.",
  },
  {
    question: 'What happens if my team wins the championship?',
    answer:
      'If your team wins the Big Game, each share pays out $100. Pick the champion early and maximize your returns throughout the entire season.',
  },
  {
    question: 'Is this real money or just a game?',
    answer:
      'You start with $10,000 in virtual trading money to learn the platform risk-free. This allows you to practice trading strategies and understand how the market works before any real money is involved. Think of it as a fantasy stock market for sports!',
  },
  {
    question: 'How are team prices determined?',
    answer:
      'Team prices are calculated from real championship odds published by major sportsbooks. When a team wins games or their championship odds improve, their stock price increases. When they lose or odds worsen, prices decrease. This creates a realistic market simulation for all 94 NFL, NHL, and NBA teams.',
  },
  {
    question: 'Can I lose money?',
    answer:
      "Since you're trading with virtual money, there's no real financial risk. However, in the simulation, yes - if you buy high and sell low, or if your teams perform poorly, your virtual portfolio value can decrease. This mirrors real market dynamics and helps you learn smart trading strategies.",
  },
  {
    question: 'Do I need a credit card to sign up?',
    answer:
      "No! Sign up is completely free and requires no credit card. You'll get $10,000 in virtual trading money immediately upon registration. Start trading and competing on the leaderboard right away with zero financial commitment.",
  },
  {
    question: 'Is Sporty Stocks gambling?',
    answer:
      'No. Sporty Stocks uses only virtual play money. There are no real money transactions, deposits, or withdrawals. You cannot win or lose real money. It is a game, completely safe for all ages.',
  },
  {
    question: 'Is Sporty Stocks safe for teenagers?',
    answer:
      'Yes! Since it uses only play money with no financial risk, it is an excellent educational tool for learning how stock markets work. Many students use it to understand trading concepts like buy low/sell high, portfolio diversification, and market dynamics.',
  },
  {
    question: 'What sports leagues are available?',
    answer:
      'Sporty Stocks supports NFL (32 teams), NHL (32 teams), and NBA (30 teams) - 94 total teams you can trade. Each league has its own championship: Super Bowl, Stanley Cup, and NBA Finals.',
  },
  {
    question: 'How can I compete with friends?',
    answer:
      'Sporty Stocks has social features including public portfolios, a follower system, and leaderboards. You can follow your friends, view their trades and holdings, and compete for top rankings on weekly, monthly, and all-time leaderboards.',
  },
  {
    question: 'What are sports stocks?',
    answer:
      'Sports stocks are shares of professional sports teams that you can buy and sell on our sports stock market. Each team (NFL, NHL, NBA) has a stock price based on their championship odds. You trade these sports stocks just like real stocks - buy low, sell high, and profit from price movements.',
  },
  {
    question: 'How do I become a sporty trader?',
    answer:
      'To become a sporty trader, simply sign up for free and you will receive $10,000 in play money. Then start making sporty trades by buying and selling sports stocks for NFL, NHL, and NBA teams. Track your performance on the leaderboard and compete with other sporty traders.',
  },
]

export function LandingFAQ() {
  return (
    <section
      className="w-full max-w-3xl mx-auto space-y-8"
      aria-label="Frequently asked questions"
    >
      <div className="text-center space-y-4">
        <h2 className="text-3xl font-bold">Frequently Asked Questions</h2>
      </div>

      <Accordion type="single" collapsible className="w-full">
        {faqData.map((faq, index) => (
          <AccordionItem key={index} value={`item-${index}`}>
            <AccordionTrigger className="text-left">
              {faq.question}
            </AccordionTrigger>
            <AccordionContent className="text-muted-foreground">
              {faq.answer}
            </AccordionContent>
          </AccordionItem>
        ))}
      </Accordion>
    </section>
  )
}
