import { auth } from '@clerk/nextjs/server'
import { redirect } from 'next/navigation'
import Link from 'next/link'
import { Button } from '@/components/ui/button'

export default async function HomePage() {
  const { userId } = await auth()

  // If user is authenticated, redirect to market
  if (userId) {
    redirect('/market')
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-gradient-to-b from-background to-muted/20">
      <div className="container flex max-w-4xl flex-col items-center gap-8 px-4 text-center">
        <h1 className="text-balance text-5xl font-bold tracking-tight sm:text-6xl lg:text-7xl">
          Sports Stock Market
        </h1>
        <p className="text-pretty text-lg text-muted-foreground sm:text-xl">
          Trade stocks of your favorite NFL, NBA, and NHL teams. Earn dividends
          when they win and cash out big when they win championships.
        </p>

        <div className="flex flex-col gap-4 sm:flex-row">
          <Button asChild size="lg">
            <Link href="/sign-up">Get Started</Link>
          </Button>
          <Button asChild variant="outline" size="lg">
            <Link href="/sign-in">Sign In</Link>
          </Button>
        </div>

        <div className="mt-12 grid gap-8 sm:grid-cols-3">
          <div className="flex flex-col gap-2">
            <div className="text-3xl font-bold">$10,000</div>
            <div className="text-sm text-muted-foreground">
              Starting Balance
            </div>
          </div>
          <div className="flex flex-col gap-2">
            <div className="text-3xl font-bold">3 Sports</div>
            <div className="text-sm text-muted-foreground">NFL, NBA, NHL</div>
          </div>
          <div className="flex flex-col gap-2">
            <div className="text-3xl font-bold">24/7</div>
            <div className="text-sm text-muted-foreground">
              Trading Available
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
