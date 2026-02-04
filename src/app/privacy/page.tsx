import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { ArrowLeft } from 'lucide-react'
import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Privacy Policy - Sporty Stocks',
  description: 'Privacy policy for Sporty Stocks sports based stock market',
}

export default function PrivacyPage() {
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
          <CardTitle className="text-3xl">Privacy Policy</CardTitle>
          <p className="text-sm text-muted-foreground">
            Last updated: {new Date().toLocaleDateString()}
          </p>
        </CardHeader>
        <CardContent className="prose prose-sm max-w-none space-y-6">
          <section>
            <h2 className="text-xl font-semibold mb-3">Introduction</h2>
            <p className="text-muted-foreground">
              This privacy policy outlines how Sporty Stocks collects, uses, and
              protects your personal information when you use our sports based
              stock market game.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-semibold mb-3">
              Information We Collect
            </h2>
            <p className="text-muted-foreground mb-2">We may collect:</p>
            <ul className="list-disc list-inside text-muted-foreground space-y-1">
              <li>Account information (email, username)</li>
              <li>Game activity and statistics</li>
              <li>Device and browser information</li>
              <li>Usage data and analytics</li>
            </ul>
          </section>

          <section>
            <h2 className="text-xl font-semibold mb-3">
              How We Use Your Information
            </h2>
            <p className="text-muted-foreground mb-2">
              Your information is used to:
            </p>
            <ul className="list-disc list-inside text-muted-foreground space-y-1">
              <li>Provide and improve the game experience</li>
              <li>Maintain your account and game progress</li>
              <li>Send important updates and notifications</li>
              <li>Analyze usage patterns to enhance features</li>
            </ul>
          </section>

          <section>
            <h2 className="text-xl font-semibold mb-3">Play Money Game</h2>
            <p className="text-muted-foreground">
              Sporty Stocks is a fantasy game using virtual currency only. No
              real money transactions occur on our platform. All trades and
              payouts are in play money with no cash value.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-semibold mb-3">Data Security</h2>
            <p className="text-muted-foreground">
              We implement appropriate security measures to protect your
              personal information. However, no method of transmission over the
              internet is 100% secure.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-semibold mb-3">Your Rights</h2>
            <p className="text-muted-foreground mb-2">You have the right to:</p>
            <ul className="list-disc list-inside text-muted-foreground space-y-1">
              <li>Access your personal data</li>
              <li>Correct inaccurate data</li>
              <li>Request deletion of your data</li>
              <li>Export your data</li>
            </ul>
            <p className="text-muted-foreground mt-3">
              To delete your account and all associated data, visit the{' '}
              <Link
                href="/account/delete"
                className="text-primary hover:underline"
              >
                account deletion page
              </Link>
              .
            </p>
          </section>

          <section>
            <h2 className="text-xl font-semibold mb-3">Contact Us</h2>
            <p className="text-muted-foreground">
              If you have questions about this privacy policy, please contact us
              at{' '}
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
          {/*    This is a placeholder privacy policy. Please consult with legal*/}
          {/*    counsel to create a comprehensive privacy policy that complies*/}
          {/*    with applicable laws and regulations.*/}
          {/*  </p>*/}
          {/*</div>*/}
        </CardContent>
      </Card>
    </div>
  )
}
