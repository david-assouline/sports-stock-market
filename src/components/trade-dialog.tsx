'use client'

import * as React from 'react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  buyShares,
  sellShares,
  type SerializedHolding,
} from '@/app/market/trade-actions'
import type { TeamWithPricing } from '@/app/market/actions'
import { toast } from 'sonner'

interface TradeDialogProps {
  mode: 'buy' | 'sell'
  team: TeamWithPricing
  currentHolding?: SerializedHolding | null
  userBalance?: number
  open: boolean
  onOpenChange: (open: boolean) => void
  onSuccess?: () => void
}

export function TradeDialog({
  mode,
  team,
  currentHolding,
  userBalance = 0,
  open,
  onOpenChange,
  onSuccess,
}: TradeDialogProps) {
  const [quantity, setQuantity] = React.useState<string>('1')
  const [isSubmitting, setIsSubmitting] = React.useState(false)

  // Parse quantity
  const parsedQuantity = parseInt(quantity, 10)
  const isValidQuantity =
    !isNaN(parsedQuantity) && parsedQuantity >= 1 && parsedQuantity <= 500

  // Calculate total cost/revenue
  const total = isValidQuantity ? parsedQuantity * team.currentPrice : 0

  // Validation
  const canAfford = mode === 'buy' ? userBalance >= total : true
  const hasEnoughShares =
    mode === 'sell'
      ? currentHolding && currentHolding.quantity >= parsedQuantity
      : true

  // Check if team is locked for trading
  const isTeamLocked = team.isLocked || false

  const canSubmit =
    isValidQuantity &&
    !isSubmitting &&
    canAfford &&
    hasEnoughShares &&
    !isTeamLocked

  // Error message
  const errorMessage = React.useMemo(() => {
    if (isTeamLocked) {
      return team.lockReason || 'Trading is currently locked for this team'
    }
    if (!isValidQuantity) {
      return 'Quantity must be between 1 and 500 shares'
    }
    if (mode === 'buy' && !canAfford) {
      return `Insufficient funds. You need $${total.toFixed(2)} but only have $${userBalance.toFixed(2)}`
    }
    if (mode === 'sell' && !hasEnoughShares) {
      return `You only own ${currentHolding?.quantity || 0} shares`
    }
    return null
  }, [
    isTeamLocked,
    team.lockReason,
    isValidQuantity,
    mode,
    canAfford,
    hasEnoughShares,
    total,
    userBalance,
    currentHolding,
  ])

  // Handle submit
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!canSubmit) return

    setIsSubmitting(true)

    try {
      const result =
        mode === 'buy'
          ? await buyShares(team.id, parsedQuantity)
          : await sellShares(team.id, parsedQuantity)

      if (result.success) {
        // Success - show toast and close dialog
        toast.success(mode === 'buy' ? 'Shares purchased!' : 'Shares sold!', {
          description: `${mode === 'buy' ? 'Bought' : 'Sold'} ${parsedQuantity} shares of ${team.fullName} at $${team.currentPrice.toFixed(2)}/share`,
        })
        onOpenChange(false)
        setQuantity('1')
        onSuccess?.()
      } else {
        // Show error toast
        toast.error('Transaction failed', {
          description: result.error || 'An unexpected error occurred',
        })
      }
    } catch {
      toast.error('Transaction failed', {
        description: 'An unexpected error occurred. Please try again.',
      })
    } finally {
      setIsSubmitting(false)
    }
  }

  // Reset quantity when dialog opens
  const [prevOpen, setPrevOpen] = React.useState(open)
  if (open !== prevOpen) {
    setPrevOpen(open)
    if (open) setQuantity('1')
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>
            {mode === 'buy' ? 'Buy' : 'Sell'} {team.fullName}
          </DialogTitle>
          <DialogDescription>
            {mode === 'buy'
              ? `Purchase shares at $${team.currentPrice.toFixed(2)} per share`
              : `Sell shares at $${team.currentPrice.toFixed(2)} per share`}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit}>
          <div className="space-y-4 py-4">
            {/* Lock Warning - Show prominently at top */}
            {isTeamLocked && (
              <div className="rounded-lg border border-amber-500 bg-amber-500/10 p-4">
                <div className="flex items-start gap-3">
                  <div className="rounded-full bg-amber-500/20 p-1">
                    <svg
                      className="h-5 w-5 text-amber-500"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"
                      />
                    </svg>
                  </div>
                  <div className="flex-1">
                    <div className="font-semibold text-amber-500">
                      Trading Locked
                    </div>
                    <p className="mt-1 text-sm text-amber-600 dark:text-amber-400">
                      {team.lockReason ||
                        'Trading is currently locked for this team'}
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* Current Holding (for sell) */}
            {mode === 'sell' && currentHolding && (
              <div className="rounded-lg border border-border bg-muted/50 p-3">
                <div className="text-sm text-muted-foreground">
                  You currently own
                </div>
                <div className="text-lg font-semibold">
                  {currentHolding.quantity} shares
                </div>
                <div className="text-xs text-muted-foreground">
                  Avg. cost: ${currentHolding.averageCost.toFixed(2)}/share
                </div>
              </div>
            )}

            {/* Balance (for buy) */}
            {mode === 'buy' && (
              <div className="rounded-lg border border-border bg-muted/50 p-3">
                <div className="text-sm text-muted-foreground">
                  Available balance
                </div>
                <div className="text-lg font-semibold">
                  ${userBalance.toFixed(2)}
                </div>
              </div>
            )}

            {/* Quantity Input */}
            <div className="space-y-2">
              <Label htmlFor="quantity">Quantity</Label>
              <Input
                id="quantity"
                type="number"
                min="1"
                max="500"
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                placeholder="Enter number of shares"
                autoFocus
                disabled={isTeamLocked}
              />
              <p className="text-xs text-muted-foreground">
                Maximum 500 shares per order
              </p>
            </div>

            {/* Total Calculation */}
            {isValidQuantity && (
              <div className="rounded-lg border border-border bg-muted/50 p-3">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-sm text-muted-foreground">
                      {mode === 'buy' ? 'Total Cost' : 'Total Revenue'}
                    </div>
                    <div className="text-2xl font-bold">
                      ${total.toFixed(2)}
                    </div>
                  </div>
                  <div className="text-right text-xs text-muted-foreground">
                    {parsedQuantity} × ${team.currentPrice.toFixed(2)}
                  </div>
                </div>
              </div>
            )}

            {/* Error Message (only show non-lock errors here since lock is shown prominently above) */}
            {errorMessage && !isTeamLocked && (
              <div className="rounded-lg border border-destructive bg-destructive/10 p-3">
                <p className="text-sm text-destructive">{errorMessage}</p>
              </div>
            )}
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={isSubmitting}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant={mode === 'buy' ? 'default' : 'destructive'}
              disabled={!canSubmit}
            >
              {isSubmitting
                ? mode === 'buy'
                  ? 'Buying...'
                  : 'Selling...'
                : mode === 'buy'
                  ? 'Buy Shares'
                  : 'Sell Shares'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
