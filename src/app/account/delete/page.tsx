'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { ArrowLeft, AlertTriangle } from 'lucide-react'
import { deleteAccount } from './actions'

export default function DeleteAccountPage() {
  const [confirmation, setConfirmation] = useState('')
  const [showDialog, setShowDialog] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const router = useRouter()
  const supabase = createClient()

  const handleDeleteRequest = () => {
    if (confirmation !== 'DELETE') {
      setError('Please type DELETE to confirm')
      return
    }
    setShowDialog(true)
  }

  const handleConfirmDelete = async () => {
    setLoading(true)
    setError(null)

    try {
      const result = await deleteAccount()

      if (!result.success) {
        setError(result.error || 'Failed to delete account')
        setLoading(false)
        setShowDialog(false)
        return
      }

      // Sign out and redirect
      await supabase.auth.signOut()
      router.push('/?deleted=true')
    } catch {
      setError('An unexpected error occurred')
      setLoading(false)
      setShowDialog(false)
    }
  }

  return (
    <div className="container mx-auto max-w-2xl px-4 py-12">
      <div className="mb-6">
        <Button asChild variant="ghost" size="sm">
          <Link href="/dashboard">
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back to Dashboard
          </Link>
        </Button>
      </div>

      <Card className="border-destructive/50">
        <CardHeader>
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-destructive/10">
              <AlertTriangle className="h-5 w-5 text-destructive" />
            </div>
            <div>
              <CardTitle className="text-2xl">Delete Account</CardTitle>
              <CardDescription>
                Permanently delete your account and all associated data
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-4">
            <h3 className="mb-2 font-semibold text-destructive">Warning</h3>
            <p className="text-sm text-muted-foreground">
              This action is <strong>permanent and cannot be undone</strong>.
              Once you delete your account, all of your data will be permanently
              removed from our servers.
            </p>
          </div>

          <div className="space-y-3">
            <h3 className="font-semibold">What will be deleted:</h3>
            <ul className="list-inside list-disc space-y-1 text-sm text-muted-foreground">
              <li>Your profile and account information</li>
              <li>All your stock holdings</li>
              <li>Your transaction history</li>
              <li>Your portfolio history and performance data</li>
              <li>Your leaderboard ranking</li>
              <li>Any referral data associated with your account</li>
            </ul>
          </div>

          {error && (
            <div className="rounded-md bg-destructive/10 p-3 text-sm text-destructive">
              {error}
            </div>
          )}

          <div className="space-y-2">
            <Label htmlFor="confirmation">
              Type <strong>DELETE</strong> to confirm
            </Label>
            <Input
              id="confirmation"
              type="text"
              placeholder="DELETE"
              value={confirmation}
              onChange={(e) => setConfirmation(e.target.value)}
              disabled={loading}
            />
          </div>

          <Button
            variant="destructive"
            className="w-full"
            onClick={handleDeleteRequest}
            disabled={loading || confirmation !== 'DELETE'}
          >
            {loading ? 'Deleting...' : 'Delete My Account'}
          </Button>

          <p className="text-center text-xs text-muted-foreground">
            If you have any questions, please{' '}
            <Link href="/contact" className="underline hover:text-primary">
              contact support
            </Link>{' '}
            before deleting your account.
          </p>
        </CardContent>
      </Card>

      <AlertDialog open={showDialog} onOpenChange={setShowDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Are you absolutely sure?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently delete your account and remove all your data
              from our servers. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={loading}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleConfirmDelete}
              disabled={loading}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {loading ? 'Deleting...' : 'Yes, delete my account'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
