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
      'Purchase shares of NFL teams you believe will perform well during the season. Simply browse the market, select a team, choose how many shares you want to buy, and confirm your order. Prices fluctuate based on win probability and market demand.',
  },
  {
    question: 'How do I earn dividends?',
    answer:
      'Collect $2 per share for every regular season game your teams win. Dividends are automatically credited to your account after each game. The more shares you own and the more games your teams win, the more you earn in passive income.',
  },
  {
    question: 'Can I trade shares anytime?',
    answer:
      "Yes! Buy and sell shares throughout the season at current market prices. There are no lock-in periods or restrictions. Trade as frequently as you want and profit from price movements as team performance changes. It's your portfolio, you're in control.",
  },
  {
    question: 'What happens if my team wins the championship?',
    answer:
      'If your team wins the Big Game, each share pays out $100. This is in addition to all the dividends you earned during the season. Pick the champion early and maximize your returns throughout the entire season.',
  },
  {
    question: 'Is this real money or just a game?',
    answer:
      'You start with $10,000 in virtual trading money to learn the platform risk-free. This allows you to practice trading strategies and understand how the market works before any real money is involved. Think of it as a fantasy stock market for sports!',
  },
  {
    question: 'How are team prices determined?',
    answer:
      'Team prices are determined by market supply and demand, similar to real stock markets. Factors include team performance, win probability, playoff chances, injuries, and trading activity. The market adjusts prices in real-time based on all these factors.',
  },
  {
    question: 'Can I lose money?',
    answer:
      "Since you're trading with virtual money, there's no real financial risk. However, in the simulation, yes - if you buy high and sell low, or if your teams lose consistently, your virtual portfolio value can decrease. This mirrors real market dynamics and helps you learn smart trading strategies.",
  },
  {
    question: 'Do I need a credit card to sign up?',
    answer:
      "No! Sign up is completely free and requires no credit card. You'll get $10,000 in virtual trading money immediately upon registration. Start trading, earning dividends, and competing on the leaderboard right away with zero financial commitment.",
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
