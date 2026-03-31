import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { ArrowLeft } from 'lucide-react'
import type { Metadata } from 'next'
import { getAllTeams } from '@/lib/supabase/repositories/team'
import { TeamAvatar } from '@/components/team-avatar'

export const metadata: Metadata = {
  title: 'All Teams - Trade NFL, NHL, NBA & MLB Team Shares',
  description:
    'Browse all professional sports teams available on Sporty Stocks. Trade shares of NFL, NHL, NBA, and MLB teams with play money.',
  alternates: {
    canonical: 'https://sportystocks.com/teams',
  },
  openGraph: {
    title: 'All Teams | Sporty Stocks',
    description:
      'Trade shares of NFL, NHL, NBA, and MLB teams. View all available teams and their current prices.',
    url: 'https://sportystocks.com/teams',
    images: [
      {
        url: '/assets/meta-img.png',
        width: 1200,
        height: 630,
        alt: 'Sporty Stocks - All NFL, NHL, NBA & MLB Teams',
      },
    ],
  },
}

export default async function TeamsPage() {
  const teams = await getAllTeams()

  const nflTeams = teams
    .filter((t) => t.sport === 'NFL')
    .sort((a, b) => a.full_name.localeCompare(b.full_name))
  const nhlTeams = teams
    .filter((t) => t.sport === 'NHL')
    .sort((a, b) => a.full_name.localeCompare(b.full_name))
  const nbaTeams = teams
    .filter((t) => t.sport === 'NBA')
    .sort((a, b) => a.full_name.localeCompare(b.full_name))
  const mlbTeams = teams
    .filter((t) => t.sport === 'MLB')
    .sort((a, b) => a.full_name.localeCompare(b.full_name))

  return (
    <div className="container mx-auto max-w-6xl px-4 py-12">
      <div className="mb-6">
        <Button asChild variant="ghost" size="sm">
          <Link href="/">
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back to Home
          </Link>
        </Button>
      </div>

      <div className="mb-8">
        <h1 className="text-3xl font-bold mb-2">All Teams</h1>
        <p className="text-muted-foreground">
          Trade shares of professional sports teams across NFL, NHL, NBA, and
          MLB
        </p>
      </div>

      {/* Sport Navigation */}
      <div className="flex gap-4 mb-8 flex-wrap">
        <Button asChild variant="outline">
          <Link href="/teams/nfl">NFL ({nflTeams.length} teams)</Link>
        </Button>
        <Button asChild variant="outline">
          <Link href="/teams/nhl">NHL ({nhlTeams.length} teams)</Link>
        </Button>
        <Button asChild variant="outline">
          <Link href="/teams/nba">NBA ({nbaTeams.length} teams)</Link>
        </Button>
        <Button asChild variant="outline">
          <Link href="/teams/mlb">MLB ({mlbTeams.length} teams)</Link>
        </Button>
      </div>

      {/* NFL Section */}
      <Card className="mb-8">
        <CardHeader>
          <CardTitle className="flex items-center justify-between">
            <span>NFL Teams</span>
            <Button asChild variant="ghost" size="sm">
              <Link href="/teams/nfl">View All</Link>
            </Button>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4">
            {nflTeams.map((team) => (
              <Link
                key={team.id}
                href={`/teams/nfl/${team.team_abbreviation.toLowerCase()}`}
                className="flex flex-col items-center p-3 rounded-lg border hover:bg-muted/50 transition-colors"
              >
                <TeamAvatar
                  ticker={team.team_abbreviation}
                  color={team.color}
                  size="sm"
                  alt={`${team.full_name} logo`}
                />
                <span className="text-xs font-medium mt-2 text-center">
                  {team.team_abbreviation}
                </span>
              </Link>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* NHL Section */}
      <Card className="mb-8">
        <CardHeader>
          <CardTitle className="flex items-center justify-between">
            <span>NHL Teams</span>
            <Button asChild variant="ghost" size="sm">
              <Link href="/teams/nhl">View All</Link>
            </Button>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4">
            {nhlTeams.map((team) => (
              <Link
                key={team.id}
                href={`/teams/nhl/${team.team_abbreviation.toLowerCase()}`}
                className="flex flex-col items-center p-3 rounded-lg border hover:bg-muted/50 transition-colors"
              >
                <TeamAvatar
                  ticker={team.team_abbreviation}
                  color={team.color}
                  size="sm"
                  alt={`${team.full_name} logo`}
                />
                <span className="text-xs font-medium mt-2 text-center">
                  {team.team_abbreviation}
                </span>
              </Link>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* NBA Section */}
      <Card className="mb-8">
        <CardHeader>
          <CardTitle className="flex items-center justify-between">
            <span>NBA Teams</span>
            <Button asChild variant="ghost" size="sm">
              <Link href="/teams/nba">View All</Link>
            </Button>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4">
            {nbaTeams.map((team) => (
              <Link
                key={team.id}
                href={`/teams/nba/${team.team_abbreviation.toLowerCase()}`}
                className="flex flex-col items-center p-3 rounded-lg border hover:bg-muted/50 transition-colors"
              >
                <TeamAvatar
                  ticker={team.team_abbreviation}
                  color={team.color}
                  size="sm"
                  alt={`${team.full_name} logo`}
                />
                <span className="text-xs font-medium mt-2 text-center">
                  {team.team_abbreviation}
                </span>
              </Link>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* MLB Section */}
      <Card className="mb-8">
        <CardHeader>
          <CardTitle className="flex items-center justify-between">
            <span>MLB Teams</span>
            <Button asChild variant="ghost" size="sm">
              <Link href="/teams/mlb">View All</Link>
            </Button>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4">
            {mlbTeams.map((team) => (
              <Link
                key={team.id}
                href={`/teams/mlb/${team.team_abbreviation.toLowerCase()}`}
                className="flex flex-col items-center p-3 rounded-lg border hover:bg-muted/50 transition-colors"
              >
                <TeamAvatar
                  ticker={team.team_abbreviation}
                  color={team.color}
                  size="sm"
                  alt={`${team.full_name} logo`}
                />
                <span className="text-xs font-medium mt-2 text-center">
                  {team.team_abbreviation}
                </span>
              </Link>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* CTA */}
      <Card className="text-center p-8">
        <h2 className="text-2xl font-bold mb-4">Ready to Start Trading?</h2>
        <p className="text-muted-foreground mb-6">
          Get $10,000 in play money and start building your portfolio
        </p>
        <div className="flex gap-4 justify-center flex-wrap">
          <Button asChild size="lg">
            <Link href="/sign-up">Get Started - It&apos;s Free</Link>
          </Button>
          <Button asChild variant="outline" size="lg">
            <Link href="/market">View Live Market</Link>
          </Button>
        </div>
      </Card>
    </div>
  )
}
