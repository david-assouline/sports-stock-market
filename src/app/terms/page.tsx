import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { ArrowLeft } from 'lucide-react'
import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Terms of Service - Sporty Stocks',
  description:
    'Terms of service for Sporty Stocks sports based stock market game',
}

export default function TermsPage() {
  return (
    <div className="container mx-auto max-w-4xl px-4 py-12">
      <div className="mb-6">
        <Button asChild variant="ghost" size="sm">
          <Link href="/">
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back to Home
          </Link>
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-3xl">Terms of Service</CardTitle>
          <p className="text-sm text-muted-foreground">
            Last updated: {new Date().toLocaleDateString()}
          </p>
        </CardHeader>
        <CardContent className="prose prose-sm max-w-none space-y-6">
          <section>
            <h2 className="text-xl font-semibold mb-3">Acceptance of Terms</h2>
            <p className="text-muted-foreground">
              By accessing and using Sporty Stocks, you accept and agree to be
              bound by these Terms of Service. If you do not agree, please do
              not use our service.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-semibold mb-3">Play Money Only</h2>
            <p className="text-muted-foreground">
              Sporty Stocks is a sports based stock market game that uses
              virtual currency only. All trades, shares, dividends, and payouts
              have no real monetary value. This is not gambling and involves no
              real money transactions.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-semibold mb-3">User Accounts</h2>
            <p className="text-muted-foreground mb-2">
              When creating an account:
            </p>
            <ul className="list-disc list-inside text-muted-foreground space-y-1">
              <li>You must provide accurate information</li>
              <li>You are responsible for maintaining account security</li>
              <li>One account per person is permitted</li>
              <li>We reserve the right to suspend or terminate accounts</li>
            </ul>
          </section>

          <section>
            <h2 className="text-xl font-semibold mb-3">Acceptable Use</h2>
            <p className="text-muted-foreground mb-2">You agree not to:</p>
            <ul className="list-disc list-inside text-muted-foreground space-y-1">
              <li>Cheat, exploit bugs, or manipulate the game</li>
              <li>Use bots or automated tools</li>
              <li>Harass or abuse other users</li>
              <li>Violate any applicable laws or regulations</li>
            </ul>
          </section>

          <section>
            <h2 className="text-xl font-semibold mb-3">
              Intellectual Property
            </h2>
            <p className="text-muted-foreground">
              All content, features, and functionality of Sporty Stocks are
              owned by us and protected by intellectual property laws. NFL team
              names and logos are trademarks of their respective owners.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-semibold mb-3">Disclaimers</h2>
            <p className="text-muted-foreground">
              The service is provided &quot;as is&quot; without warranties of
              any kind. We do not guarantee uninterrupted or error-free service.
              Game mechanics, prices, and features may change at any time.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-semibold mb-3">
              Limitation of Liability
            </h2>
            <p className="text-muted-foreground">
              We are not liable for any damages arising from your use of the
              service, including lost virtual currency, game progress, or data.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-semibold mb-3">Changes to Terms</h2>
            <p className="text-muted-foreground">
              We reserve the right to modify these terms at any time. Continued
              use of the service after changes constitutes acceptance of the new
              terms.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-semibold mb-3">Contact</h2>
            <p className="text-muted-foreground">
              Questions about these terms? Contact us at{' '}
              <a
                href="mailto:support@sportystocks.com"
                className="text-primary hover:underline"
              >
                support@sportystocks.com
              </a>
            </p>
          </section>

          {/*<div className="rounded-lg bg-muted/50 p-4 mt-6">*/}
          {/*  <p className="text-sm text-muted-foreground italic">*/}
          {/*    This is a placeholder terms of service. Please consult with legal*/}
          {/*    counsel to create comprehensive terms that comply with applicable*/}
          {/*    laws and regulations.*/}
          {/*  </p>*/}
          {/*</div>*/}
        </CardContent>
      </Card>
    </div>
  )
}
