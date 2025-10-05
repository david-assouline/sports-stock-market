import { auth, currentUser } from '@clerk/nextjs/server'
import { redirect } from 'next/navigation'
import { SignOutButton } from '@clerk/nextjs'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'

export default async function MarketPage() {
  const { userId } = await auth()

  if (!userId) {
    redirect('/sign-in')
  }

  const user = await currentUser()

  return (
    <div className="min-h-screen bg-gradient-to-b from-background to-muted/20">
      <header className="border-b">
        <div className="container mx-auto flex items-center justify-between px-4 py-4">
          <h1 className="text-2xl font-bold">Sports Stock Market</h1>
          <div className="flex items-center gap-4">
            <span className="text-sm text-muted-foreground">
              {user?.emailAddresses[0]?.emailAddress}
            </span>
            <SignOutButton>
              <Button variant="outline">Sign Out</Button>
            </SignOutButton>
          </div>
        </div>
      </header>

      <main className="container mx-auto px-4 py-8">
        <div className="mb-8">
          <h2 className="text-3xl font-bold">
            Welcome, {user?.firstName || 'Trader'}!
          </h2>
          <p className="text-muted-foreground">
            Start trading your favorite sports teams
          </p>
        </div>

        <div className="grid gap-6 md:grid-cols-3">
          <Card>
            <CardHeader>
              <CardTitle>Portfolio Value</CardTitle>
              <CardDescription>Your current holdings</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold">$10,000.00</div>
              <p className="text-sm text-muted-foreground">Starting balance</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>NFL Teams</CardTitle>
              <CardDescription>32 teams available</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold">0</div>
              <p className="text-sm text-muted-foreground">Teams owned</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>NBA Teams</CardTitle>
              <CardDescription>30 teams available</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold">0</div>
              <p className="text-sm text-muted-foreground">Teams owned</p>
            </CardContent>
          </Card>
        </div>

        <Card className="mt-6">
          <CardHeader>
            <CardTitle>Market Overview</CardTitle>
            <CardDescription>Live trading data coming soon</CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-muted-foreground">
              Start building your sports portfolio by selecting teams to invest
              in. Earn dividends when your teams win and cash out big when they
              win championships!
            </p>
          </CardContent>
        </Card>
      </main>
    </div>
  )
}
