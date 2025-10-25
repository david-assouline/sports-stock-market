'use client'

import { TeamAvatar } from '@/components/team-avatar'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import type { SerializedDividend } from '@/app/portfolio/actions'

interface DividendsTableProps {
  showHeader?: boolean
  className?: string
  dividends: SerializedDividend[]
}

export function DividendsTable({
  showHeader = true,
  className = '',
  dividends,
}: DividendsTableProps) {
  if (dividends.length === 0) {
    return (
      <div className={className}>
        {showHeader && (
          <div className="mb-4">
            <h2 className="text-xl font-semibold">Dividend History</h2>
            <p className="text-sm text-muted-foreground">
              Your dividend payments
            </p>
          </div>
        )}
        <div className="text-center py-12 text-muted-foreground">
          <p>No dividends received yet</p>
          <p className="text-sm mt-2">
            Hold shares in winning teams to earn dividends
          </p>
        </div>
      </div>
    )
  }

  return (
    <div className={className}>
      {showHeader && (
        <div className="mb-4">
          <h2 className="text-xl font-semibold">Dividend History</h2>
          <p className="text-sm text-muted-foreground">
            Your dividend payments
          </p>
        </div>
      )}
      <div className="overflow-hidden rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Team</TableHead>
              <TableHead>Game</TableHead>
              <TableHead className="text-right">Shares</TableHead>
              <TableHead className="text-right">Per Share</TableHead>
              <TableHead className="text-right">Total</TableHead>
              <TableHead className="text-right">Date</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {dividends.map((dividend) => {
              const gameDate = new Date(dividend.gameDetails.gameDate)
              const processedDate = new Date(dividend.processedAt)

              // Determine winner and loser for display
              const isHomeWinner =
                dividend.gameDetails.homeScore > dividend.gameDetails.awayScore
              const winningTeam = isHomeWinner
                ? dividend.gameDetails.homeTeam
                : dividend.gameDetails.awayTeam
              const losingTeam = isHomeWinner
                ? dividend.gameDetails.awayTeam
                : dividend.gameDetails.homeTeam
              const winningScore = isHomeWinner
                ? dividend.gameDetails.homeScore
                : dividend.gameDetails.awayScore
              const losingScore = isHomeWinner
                ? dividend.gameDetails.awayScore
                : dividend.gameDetails.homeScore

              return (
                <TableRow key={dividend.id}>
                  {/* Team */}
                  <TableCell>
                    <div className="flex items-center gap-3">
                      <TeamAvatar
                        ticker={dividend.teamAbbreviation}
                        color={dividend.teamColor}
                      />
                      <div>
                        <div className="font-medium">{dividend.teamName}</div>
                        <div className="text-sm text-muted-foreground">
                          {dividend.teamAbbreviation}
                        </div>
                      </div>
                    </div>
                  </TableCell>

                  {/* Game */}
                  <TableCell>
                    <div className="space-y-1">
                      <div className="text-sm font-medium">
                        {winningTeam} {winningScore} - {losingScore}{' '}
                        {losingTeam}
                      </div>
                      <div className="text-xs text-muted-foreground">
                        {dividend.gameDetails.seasonYear && (
                          <>
                            {dividend.gameDetails.seasonYear} Season
                            {dividend.gameDetails.week && (
                              <> • Week {dividend.gameDetails.week}</>
                            )}
                          </>
                        )}
                      </div>
                      <div className="text-xs text-muted-foreground">
                        {gameDate.toLocaleDateString('en-US', {
                          month: 'short',
                          day: 'numeric',
                          year: 'numeric',
                        })}
                      </div>
                    </div>
                  </TableCell>

                  {/* Shares */}
                  <TableCell className="text-right">
                    {dividend.sharesHeld}
                  </TableCell>

                  {/* Per Share */}
                  <TableCell className="text-right">
                    ${dividend.dividendPerShare.toFixed(2)}
                  </TableCell>

                  {/* Total Amount */}
                  <TableCell className="text-right">
                    <div className="font-semibold text-success">
                      +${dividend.totalAmount.toFixed(2)}
                    </div>
                  </TableCell>

                  {/* Processed Date */}
                  <TableCell className="text-right">
                    <div className="text-sm">
                      {processedDate.toLocaleDateString('en-US', {
                        month: 'short',
                        day: 'numeric',
                      })}
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {processedDate.toLocaleTimeString('en-US', {
                        hour: 'numeric',
                        minute: '2-digit',
                      })}
                    </div>
                  </TableCell>
                </TableRow>
              )
            })}
          </TableBody>
        </Table>
      </div>
    </div>
  )
}
