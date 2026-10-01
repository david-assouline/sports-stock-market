import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion'

export interface FAQItem {
  question: string
  answer: string
}

/** Shared with the landing page's FAQPage JSON-LD so markup matches what's visible. */
export const faqData: FAQItem[] = [
  {
    question: 'How do I buy team shares?',
    answer:
      'Get the Sporty Stocks app, pick a team, choose how many shares you want and confirm. Prices come from real championship odds, so every share is a call on who wins it all.',
  },
  {
    question: 'Can I trade shares anytime?',
    answer:
      'Yes. Buy and sell throughout the season at the current price. There are no lock-in periods. Trade as often as you like as your teams win, lose and move.',
  },
  {
    question: 'What happens if my team wins the championship?',
    answer:
      'Each share pays 100 SC when your team wins the Super Bowl, Stanley Cup, NBA Finals or World Series. Back the champion early and you collect the most.',
  },
  {
    question: 'Is this real money or just a game?',
    answer:
      'It is a game. You start with 1,000 SC (Sporty Coins), play money with no cash value. There are no deposits, no withdrawals and no prizes paid in real money.',
  },
  {
    question: 'How are team prices determined?',
    answer:
      'Prices are calculated from real championship odds. When a team wins games or its odds improve, its price goes up. When it loses or its odds slip, the price goes down. That keeps every NFL, NBA, NHL and MLB team priced like a live market.',
  },
  {
    question: 'Can my balance drop?',
    answer:
      'Yes, in the game. If you buy high and sell low, or your teams fade, your Sporty Coins balance goes down. Sporty Coins have no cash value, so there is never any real money at risk.',
  },
  {
    question: 'Do I need a credit card to play?',
    answer:
      'No. The app is free and asks for no payment details. Download it and you get 1,000 SC to start trading and climbing the leaderboard right away.',
  },
  {
    question: 'Is Sporty Stocks gambling?',
    answer:
      'No. Sporty Stocks uses only Sporty Coins, play money with no cash value. You cannot deposit, withdraw, win or lose real money. It is a game, safe for all ages.',
  },
  {
    question: 'Is Sporty Stocks safe for teenagers?',
    answer:
      'Yes. There is no real money involved, which makes it a fun way to learn how markets work: buy low, sell high, spread your picks and watch prices react to the news.',
  },
  {
    question: 'What sports leagues are available?',
    answer:
      'NFL (32 teams), NBA (30 teams), NHL (32 teams) and MLB (30 teams). Each league has its own championship: the Super Bowl, NBA Finals, Stanley Cup and World Series.',
  },
  {
    question: 'How can I compete with friends?',
    answer:
      'Follow friends, see their trades and holdings, and compete for the top spots on weekly, monthly and all-time leaderboards.',
  },
  {
    question: 'What are sports stocks?',
    answer:
      'Sports stocks are shares of pro sports teams that you buy and sell on the Sporty Stocks market. Each team has a price based on its championship odds. Trade them like stocks: buy low, sell high.',
  },
  {
    question: 'How do I become a sporty trader?',
    answer:
      'Get the app and you start with 1,000 SC in play money. Buy and sell shares of NFL, NBA, NHL and MLB teams, track your results on the leaderboard and see how you stack up against other sporty traders.',
  },
]

export function LandingFAQ() {
  return (
    <section
      className="mx-auto w-full max-w-3xl space-y-8"
      aria-labelledby="faq-heading"
    >
      <div className="space-y-3 text-center">
        <p className="font-mono text-xs uppercase tracking-[0.12em] text-text-3">
          FAQ
        </p>
        <h2
          id="faq-heading"
          className="text-3xl font-extrabold leading-none tracking-[-0.045em] sm:text-4xl"
        >
          Frequently asked questions
        </h2>
      </div>

      <Accordion type="single" collapsible className="w-full text-left">
        {faqData.map((faq, index) => (
          <AccordionItem key={faq.question} value={`item-${index}`}>
            <AccordionTrigger className="min-h-11 text-left text-base font-semibold">
              {faq.question}
            </AccordionTrigger>
            <AccordionContent className="text-base text-text-2">
              {faq.answer}
            </AccordionContent>
          </AccordionItem>
        ))}
      </Accordion>
    </section>
  )
}
