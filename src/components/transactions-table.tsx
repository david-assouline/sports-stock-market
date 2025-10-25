'use client'

import { useState } from 'react'
import {
  IconChevronLeft,
  IconChevronRight,
  IconChevronsLeft,
  IconChevronsRight,
} from '@tabler/icons-react'
import { TeamAvatar } from '@/components/team-avatar'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { Button } from '@/components/ui/button'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Label } from '@/components/ui/label'
import type { SerializedPortfolioTransaction } from '@/app/portfolio/actions'

interface TransactionsTableProps {
  transactions: SerializedPortfolioTransaction[]
}

export function TransactionsTable({ transactions }: TransactionsTableProps) {
  const [pageIndex, setPageIndex] = useState(0)
  const [pageSize, setPageSize] = useState(10)

  // Filter out dividend transactions
  const filteredTransactions = transactions.filter(
    (transaction) => transaction.type !== 'DIVIDEND'
  )

  const totalPages = Math.ceil(filteredTransactions.length / pageSize)
  const startIndex = pageIndex * pageSize
  const endIndex = startIndex + pageSize
  const currentPageData = filteredTransactions.slice(startIndex, endIndex)

  const canPreviousPage = pageIndex > 0
  const canNextPage = pageIndex < totalPages - 1

  return (
    <div>
      <div className="overflow-hidden rounded-lg border">
        <Table>
          <TableHeader className="bg-muted">
            <TableRow>
              <TableHead>Date</TableHead>
              <TableHead>Team</TableHead>
              <TableHead>Type</TableHead>
              <TableHead className="text-right">Quantity</TableHead>
              <TableHead className="text-right">Price</TableHead>
              <TableHead className="text-right">Total</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {currentPageData.length > 0 ? (
              currentPageData.map((transaction) => {
                const isBuyOrSell =
                  transaction.type === 'BUY' || transaction.type === 'SELL'
                const formattedDate = new Date(
                  transaction.createdAt
                ).toLocaleString('en-US', {
                  year: 'numeric',
                  month: '2-digit',
                  day: '2-digit',
                  hour: '2-digit',
                  minute: '2-digit',
                })

                return (
                  <TableRow key={transaction.id}>
                    <TableCell className="tabular-nums">
                      {formattedDate}
                    </TableCell>
                    <TableCell>
                      {transaction.teamName &&
                      transaction.teamAbbreviation &&
                      transaction.teamColor ? (
                        <div className="flex items-center gap-3">
                          <TeamAvatar
                            ticker={transaction.teamAbbreviation}
                            color={transaction.teamColor}
                            size="sm"
                          />
                          <div>
                            <div className="font-medium">
                              {transaction.teamName}
                            </div>
                            <div className="text-xs text-muted-foreground">
                              {transaction.sport}
                            </div>
                          </div>
                        </div>
                      ) : (
                        <span className="text-muted-foreground italic">
                          {transaction.type}
                        </span>
                      )}
                    </TableCell>
                    <TableCell>
                      <span
                        className={`rounded-full px-2 py-1 text-xs font-medium ${
                          transaction.type === 'BUY'
                            ? 'bg-primary/10 text-primary'
                            : transaction.type === 'SELL'
                              ? 'bg-destructive/10 text-destructive'
                              : 'bg-muted text-muted-foreground'
                        }`}
                      >
                        {transaction.type}
                      </span>
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {isBuyOrSell && transaction.quantity
                        ? transaction.quantity
                        : '-'}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {isBuyOrSell && transaction.pricePerShare
                        ? `$${transaction.pricePerShare.toFixed(2)}`
                        : '-'}
                    </TableCell>
                    <TableCell className="text-right font-medium tabular-nums">
                      <span
                        className={
                          transaction.amount >= 0
                            ? 'text-primary'
                            : 'text-destructive'
                        }
                      >
                        {transaction.amount >= 0 ? '+' : ''}$
                        {Math.abs(transaction.amount).toFixed(2)}
                      </span>
                    </TableCell>
                  </TableRow>
                )
              })
            ) : (
              <TableRow>
                <TableCell colSpan={6} className="h-24 text-center">
                  <div className="text-muted-foreground">
                    <p className="font-medium">No transactions yet</p>
                    <p className="text-sm">
                      Your transaction history will appear here
                    </p>
                  </div>
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
      <div className="flex items-center justify-between px-4 py-4">
        <div className="text-sm text-muted-foreground">
          Showing {startIndex + 1} to{' '}
          {Math.min(endIndex, filteredTransactions.length)} of{' '}
          {filteredTransactions.length} transactions
        </div>
        <div className="flex w-full items-center gap-8 lg:w-fit">
          <div className="hidden items-center gap-2 lg:flex">
            <Label htmlFor="rows-per-page" className="text-sm font-medium">
              Rows per page
            </Label>
            <Select
              value={`${pageSize}`}
              onValueChange={(value) => {
                setPageSize(Number(value))
                setPageIndex(0)
              }}
            >
              <SelectTrigger size="sm" className="w-20" id="rows-per-page">
                <SelectValue placeholder={pageSize} />
              </SelectTrigger>
              <SelectContent side="top">
                {[10, 20, 30, 40, 50].map((size) => (
                  <SelectItem key={size} value={`${size}`}>
                    {size}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="flex w-fit items-center justify-center text-sm font-medium">
            Page {pageIndex + 1} of {totalPages}
          </div>
          <div className="ml-auto flex items-center gap-2 lg:ml-0">
            <Button
              variant="outline"
              className="hidden h-8 w-8 p-0 lg:flex"
              onClick={() => setPageIndex(0)}
              disabled={!canPreviousPage}
            >
              <span className="sr-only">Go to first page</span>
              <IconChevronsLeft />
            </Button>
            <Button
              variant="outline"
              className="size-8"
              size="icon"
              onClick={() => setPageIndex(pageIndex - 1)}
              disabled={!canPreviousPage}
            >
              <span className="sr-only">Go to previous page</span>
              <IconChevronLeft />
            </Button>
            <Button
              variant="outline"
              className="size-8"
              size="icon"
              onClick={() => setPageIndex(pageIndex + 1)}
              disabled={!canNextPage}
            >
              <span className="sr-only">Go to next page</span>
              <IconChevronRight />
            </Button>
            <Button
              variant="outline"
              className="hidden size-8 lg:flex"
              size="icon"
              onClick={() => setPageIndex(totalPages - 1)}
              disabled={!canNextPage}
            >
              <span className="sr-only">Go to last page</span>
              <IconChevronsRight />
            </Button>
          </div>
        </div>
      </div>
    </div>
  )
}
