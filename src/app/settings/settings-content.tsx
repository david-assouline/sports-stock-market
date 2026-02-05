'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'
import { toast } from 'sonner'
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
import { AlertTriangle, Info } from 'lucide-react'
import { deleteAccount } from '@/app/account/delete/actions'

interface SettingsContentProps {
  hasPassword: boolean
}

export function SettingsContent({ hasPassword }: SettingsContentProps) {
  // Password change state
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [passwordLoading, setPasswordLoading] = useState(false)
  const [passwordError, setPasswordError] = useState<string | null>(null)

  // Delete account state
  const [confirmation, setConfirmation] = useState('')
  const [showDialog, setShowDialog] = useState(false)
  const [deleteLoading, setDeleteLoading] = useState(false)
  const [deleteError, setDeleteError] = useState<string | null>(null)

  const router = useRouter()
  const supabase = createClient()

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault()
    setPasswordError(null)

    if (newPassword.length < 6) {
      setPasswordError('Password must be at least 6 characters')
      return
    }

    if (newPassword !== confirmPassword) {
      setPasswordError('Passwords do not match')
      return
    }

    setPasswordLoading(true)

    const { error } = await supabase.auth.updateUser({
      password: newPassword,
    })

    if (error) {
      setPasswordError(error.message)
      setPasswordLoading(false)
    } else {
      toast.success('Password updated successfully')
      setNewPassword('')
      setConfirmPassword('')
      setPasswordLoading(false)
    }
  }

  const handleDeleteRequest = () => {
    if (confirmation !== 'DELETE') {
      setDeleteError('Please type DELETE to confirm')
      return
    }
    setShowDialog(true)
  }

  const handleConfirmDelete = async () => {
    setDeleteLoading(true)
    setDeleteError(null)

    try {
      const result = await deleteAccount()

      if (!result.success) {
        setDeleteError(result.error || 'Failed to delete account')
        setDeleteLoading(false)
        setShowDialog(false)
        return
      }

      await supabase.auth.signOut()
      router.push('/?deleted=true')
    } catch {
      setDeleteError('An unexpected error occurred')
      setDeleteLoading(false)
      setShowDialog(false)
    }
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      {/* Change Password Section */}
      {hasPassword ? (
        <Card>
          <CardHeader>
            <CardTitle>Change Password</CardTitle>
            <CardDescription>Update your account password</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handlePasswordChange} className="space-y-4">
              {passwordError && (
                <div className="rounded-md bg-destructive/10 p-3 text-sm text-destructive">
                  {passwordError}
                </div>
              )}

              <div className="space-y-2">
                <Label htmlFor="new-password">New Password</Label>
                <Input
                  id="new-password"
                  type="password"
                  placeholder="Enter new password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  required
                  minLength={6}
                  disabled={passwordLoading}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="confirm-password">Confirm Password</Label>
                <Input
                  id="confirm-password"
                  type="password"
                  placeholder="Confirm new password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  required
                  minLength={6}
                  disabled={passwordLoading}
                />
              </div>

              <Button type="submit" disabled={passwordLoading}>
                {passwordLoading ? 'Updating...' : 'Update Password'}
              </Button>
            </form>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardHeader>
            <CardTitle>Change Password</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-start gap-3 rounded-lg border bg-muted/50 p-4">
              <Info className="mt-0.5 h-5 w-5 text-muted-foreground" />
              <p className="text-sm text-muted-foreground">
                You signed in with Google. Password changes are managed through
                your Google account.
              </p>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Delete Account Section */}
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

          {deleteError && (
            <div className="rounded-md bg-destructive/10 p-3 text-sm text-destructive">
              {deleteError}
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
              disabled={deleteLoading}
            />
          </div>

          <Button
            variant="destructive"
            className="w-full"
            onClick={handleDeleteRequest}
            disabled={deleteLoading || confirmation !== 'DELETE'}
          >
            {deleteLoading ? 'Deleting...' : 'Delete My Account'}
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
            <AlertDialogCancel disabled={deleteLoading}>
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={handleConfirmDelete}
              disabled={deleteLoading}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {deleteLoading ? 'Deleting...' : 'Yes, delete my account'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
