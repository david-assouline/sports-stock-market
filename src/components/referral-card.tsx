'use client'

import { useState } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import {
  sendReferralInvite,
  type SendReferralResult,
} from '@/app/actions/referral'
import type { ReferralStats } from '@/lib/db/repositories/referral'
import { toast } from 'sonner'

interface ReferralCardProps {
  stats: ReferralStats
}

function formatCurrency(value: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(value)
}

function formatDate(dateString: Date | undefined): string {
  if (!dateString) return 'N/A'
  return new Date(dateString).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
}

export function ReferralCard({ stats }: ReferralCardProps) {
  const [email, setEmail] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!email.trim()) {
      toast.error('Please enter an email address')
      return
    }

    setIsSubmitting(true)

    try {
      const result: SendReferralResult = await sendReferralInvite(email)

      if (result.success) {
        toast.success(`Invitation sent to ${email}!`)
        setEmail('') // Clear the input
        // Refresh the page to update stats
        window.location.reload()
      } else {
        toast.error(result.error || 'Failed to send invitation')
      }
    } catch (error) {
      console.error('Error sending referral:', error)
      toast.error('An unexpected error occurred')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg">Refer Friends, Earn $500</CardTitle>
        {/*<CardDescription>*/}
        {/*  Invite your friends to join Sporty Stocks. You&apos;ll earn $500 when they make*/}
        {/*  their first trade!*/}
        {/*</CardDescription>*/}
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Invitation Form */}
        <form onSubmit={handleSubmit} className="space-y-3">
          <div className="flex gap-2">
            <Input
              type="email"
              placeholder="friend@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              disabled={isSubmitting}
              className="flex-1"
            />
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? 'Sending...' : 'Send Invite'}
            </Button>
          </div>
          <p className="text-xs text-muted-foreground">
            Enter your friend&apos;s email address to send them an invitation
          </p>
        </form>

        {/* Stats */}
        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <p className="text-sm text-muted-foreground">Pending Invites</p>
            <p className="text-2xl font-bold">{stats.pendingInvitations}</p>
          </div>
          <div>
            <p className="text-sm text-muted-foreground">Completed Referrals</p>
            <p className="text-2xl font-bold">{stats.completedReferrals}</p>
          </div>
          <div>
            <p className="text-sm text-muted-foreground">Total Earnings</p>
            <p className="text-2xl font-bold text-green-600">
              {formatCurrency(stats.totalEarnings)}
            </p>
          </div>
        </div>

        {/* Invitations List */}
        {stats.invitations.length > 0 && (
          <div className="space-y-2">
            <h4 className="text-sm font-medium">Your Invitations</h4>
            <div className="space-y-2 max-h-64 overflow-y-auto">
              {stats.invitations.map((invitation) => (
                <div
                  key={
                    typeof invitation._id === 'string'
                      ? invitation._id
                      : invitation._id?.toString()
                  }
                  className="flex items-center justify-between rounded-lg border p-3"
                >
                  <div className="flex-1">
                    <p className="text-sm font-medium">
                      {invitation.invitedEmail}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Sent {formatDate(invitation.invitedAt)}
                    </p>
                  </div>
                  <Badge
                    variant={
                      invitation.status === 'COMPLETED'
                        ? 'default'
                        : invitation.status === 'PENDING'
                          ? 'secondary'
                          : 'outline'
                    }
                  >
                    {invitation.status === 'COMPLETED' && '✓ Completed'}
                    {invitation.status === 'PENDING' && 'Pending'}
                    {invitation.status === 'EXPIRED' && 'Expired'}
                  </Badge>
                </div>
              ))}
            </div>
          </div>
        )}

        {stats.invitations.length === 0 && (
          <div className="text-center py-6">
            <p className="text-sm text-muted-foreground">
              You haven&apos;t sent any invitations yet. Start earning by
              inviting your friends!
            </p>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
