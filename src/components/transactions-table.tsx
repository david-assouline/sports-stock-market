'use client'

import { useState } from 'react'
import {
  IconChevronLeft,
  IconChevronRight,
  IconChevronsLeft,
  IconChevronsRight,
} from '@tabler/icons-react'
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

type Transaction = {
  id: number
  date: string
  team: string
  sport: string
  type: 'BUY' | 'SELL'
  quantity: number
  price: number
  total: number
}

const transactions: Transaction[] = [
  {
    id: 1,
    date: '2025-10-08 14:32',
    team: 'Dallas Cowboys',
    sport: 'NFL',
    type: 'BUY',
    quantity: 10,
    price: 145.32,
    total: 1453.2,
  },
  {
    id: 2,
    date: '2025-10-07 09:15',
    team: 'Los Angeles Lakers',
    sport: 'NBA',
    type: 'BUY',
    quantity: 8,
    price: 198.45,
    total: 1587.6,
  },
  {
    id: 3,
    date: '2025-10-06 16:45',
    team: 'Tampa Bay Lightning',
    sport: 'NHL',
    type: 'SELL',
    quantity: 15,
    price: 87.22,
    total: 1308.3,
  },
  {
    id: 4,
    date: '2025-10-05 11:20',
    team: 'Kansas City Chiefs',
    sport: 'NFL',
    type: 'BUY',
    quantity: 12,
    price: 156.78,
    total: 1881.36,
  },
  {
    id: 5,
    date: '2025-10-04 13:55',
    team: 'Golden State Warriors',
    sport: 'NBA',
    type: 'BUY',
    quantity: 5,
    price: 172.15,
    total: 860.75,
  },
  {
    id: 6,
    date: '2025-10-03 10:30',
    team: 'Boston Bruins',
    sport: 'NHL',
    type: 'BUY',
    quantity: 20,
    price: 92.45,
    total: 1849.0,
  },
  {
    id: 7,
    date: '2025-10-02 15:10',
    team: 'San Francisco 49ers',
    sport: 'NFL',
    type: 'BUY',
    quantity: 8,
    price: 142.8,
    total: 1142.4,
  },
  {
    id: 8,
    date: '2025-10-01 12:45',
    team: 'Tampa Bay Lightning',
    sport: 'NHL',
    type: 'BUY',
    quantity: 25,
    price: 89.1,
    total: 2227.5,
  },
  {
    id: 9,
    date: '2025-09-30 14:20',
    team: 'Dallas Cowboys',
    sport: 'NFL',
    type: 'BUY',
    quantity: 15,
    price: 132.5,
    total: 1987.5,
  },
  {
    id: 10,
    date: '2025-09-29 09:00',
    team: 'Los Angeles Lakers',
    sport: 'NBA',
    type: 'BUY',
    quantity: 10,
    price: 185.2,
    total: 1852.0,
  },
  {
    id: 11,
    date: '2025-09-28 16:30',
    team: 'Kansas City Chiefs',
    sport: 'NFL',
    type: 'BUY',
    quantity: 18,
    price: 148.9,
    total: 2680.2,
  },
  {
    id: 12,
    date: '2025-09-27 11:15',
    team: 'Golden State Warriors',
    sport: 'NBA',
    type: 'SELL',
    quantity: 7,
    price: 179.6,
    total: 1257.2,
  },
  {
    id: 13,
    date: '2025-09-26 13:40',
    team: 'Boston Bruins',
    sport: 'NHL',
    type: 'BUY',
    quantity: 15,
    price: 88.3,
    total: 1324.5,
  },
  {
    id: 14,
    date: '2025-09-25 10:05',
    team: 'San Francisco 49ers',
    sport: 'NFL',
    type: 'BUY',
    quantity: 12,
    price: 138.5,
    total: 1662.0,
  },
  {
    id: 15,
    date: '2025-09-24 15:50',
    team: 'Golden State Warriors',
    sport: 'NBA',
    type: 'BUY',
    quantity: 24,
    price: 179.6,
    total: 4310.4,
  },
]

export function TransactionsTable() {
  const [pageIndex, setPageIndex] = useState(0)
  const [pageSize, setPageSize] = useState(10)

  const totalPages = Math.ceil(transactions.length / pageSize)
  const startIndex = pageIndex * pageSize
  const endIndex = startIndex + pageSize
  const currentPageData = transactions.slice(startIndex, endIndex)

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
              currentPageData.map((transaction) => (
                <TableRow key={transaction.id}>
                  <TableCell className="tabular-nums">
                    {transaction.date}
                  </TableCell>
                  <TableCell>
                    <div>
                      <div className="font-medium">{transaction.team}</div>
                      <div className="text-xs text-muted-foreground">
                        {transaction.sport}
                      </div>
                    </div>
                  </TableCell>
                  <TableCell>
                    <span
                      className={`rounded-full px-2 py-1 text-xs font-medium ${
                        transaction.type === 'BUY'
                          ? 'bg-primary/10 text-primary'
                          : 'bg-destructive/10 text-destructive'
                      }`}
                    >
                      {transaction.type}
                    </span>
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {transaction.quantity}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    ${transaction.price.toFixed(2)}
                  </TableCell>
                  <TableCell className="text-right font-medium tabular-nums">
                    ${transaction.total.toFixed(2)}
                  </TableCell>
                </TableRow>
              ))
            ) : (
              <TableRow>
                <TableCell colSpan={6} className="h-24 text-center">
                  No transactions found.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
      <div className="flex items-center justify-between px-4 py-4">
        <div className="text-sm text-muted-foreground">
          Showing {startIndex + 1} to {Math.min(endIndex, transactions.length)}{' '}
          of {transactions.length} transactions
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
