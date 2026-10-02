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
    question: 'What are sports stocks?',
    answer:
      'Shares of pro sports teams that you buy and sell on the Sporty Stocks market. Each team has a price based on its real championship odds.',
  },
  {
    question: 'How are team prices determined?',
    answer:
      'From real championship odds. When a team wins or its odds improve, its price goes up. When it loses or its odds slip, the price goes down.',
  },
  {
    question: 'What happens if my team wins the championship?',
    answer:
      'Each share pays 100 SC when your team wins the championship. Shares from the completed season are then retired.',
  },
  {
    question: 'Can I trade shares anytime?',
    answer:
      'Buy and sell throughout the season at the current price. Trading pauses around games; the app shows when a team is locked.',
  },
  {
    question: 'What sports are available?',
    answer:
      'Teams across all major sports: football, basketball, hockey and baseball. Each sport has its own championship, and every team in it has a share price.',
  },
  {
    question: 'Is Sporty Stocks gambling?',
    answer:
      'No. You start with 1,000 SC (Sporty Coins), play money with no cash value. You cannot deposit, withdraw, win or lose real money, and the app never asks for payment details.',
  },
  {
    question: 'Is Sporty Stocks safe for teenagers?',
    answer:
      'Yes. There is no real money involved, which makes it a good way to learn how markets work: buy low, sell high, spread your picks and watch prices react to the news.',
  },
  {
    question: 'How can I compete with friends?',
    answer:
      'Follow friends, see their trades and holdings, and compete on weekly, monthly and all-time leaderboards.',
  },
]

export function LandingFAQ() {
  return (
    <section
      className="w-full max-w-3xl space-y-8"
      aria-labelledby="faq-heading"
    >
      <div>
        <h2
          id="faq-heading"
          className="text-3xl font-extrabold leading-none tracking-[-0.045em] sm:text-4xl"
        >
          Questions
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
