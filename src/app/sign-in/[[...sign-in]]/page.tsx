'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import Image from 'next/image'
import { Capacitor } from '@capacitor/core'
import { createClient } from '@/lib/supabase/client'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

export default function SignInPage() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const router = useRouter()
  const supabase = createClient()

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError(null)

    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    })

    if (error) {
      setError(error.message)
      setLoading(false)
    } else {
      router.push('/admin')
      router.refresh()
    }
  }

  const handleGoogleSignIn = async () => {
    setLoading(true)
    setError(null)

    if (Capacitor.isNativePlatform()) {
      const { Browser } = await import('@capacitor/browser')
      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: 'com.sportystocks.twa://auth/callback',
          skipBrowserRedirect: true,
        },
      })
      if (error) {
        setError(error.message)
        setLoading(false)
        return
      }
      if (data?.url) {
        await Browser.open({ url: data.url })
      }
    } else {
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: `${window.location.origin}/auth/callback`,
        },
      })
      if (error) {
        setError(error.message)
        setLoading(false)
      }
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-6 py-16 pt-[calc(4rem+var(--safe-area-top))]">
      <div className="w-full max-w-sm">
        <Link
          href="/"
          aria-label="Sporty Stocks home"
          className="inline-flex items-center gap-2.5"
        >
          <Image
            src="/assets/green-logo.svg"
            alt=""
            width={30}
            height={30}
            priority
          />
          <span className="text-lg font-bold tracking-[-0.035em]">
            Sporty Stocks
          </span>
        </Link>

        <p className="mt-10 font-mono text-xs uppercase tracking-[0.12em] text-text-3">
          Admin
        </p>
        <h1 className="mt-2 text-3xl font-extrabold tracking-[-0.045em]">
          Sign in
        </h1>
        <p className="mt-2 text-sm text-text-2">
          Restricted to the Sporty Stocks team. Players sign in inside the app.
        </p>

        <div className="mt-8 rounded-xl bg-surface p-6">
          <form onSubmit={handleSignIn} className="space-y-4">
            {error && (
              <div
                role="alert"
                className="rounded-md bg-loss-soft p-3 text-sm text-loss"
              >
                {error}
              </div>
            )}

            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                autoComplete="email"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                disabled={loading}
                className="h-11 rounded-lg bg-background"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="password">Password</Label>
              <Input
                id="password"
                type="password"
                autoComplete="current-password"
                placeholder="Enter your password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                disabled={loading}
                className="h-11 rounded-lg bg-background"
              />
            </div>

            <Button type="submit" className="w-full" disabled={loading}>
              {loading ? 'Signing in…' : 'Sign in'}
            </Button>
          </form>

          <div className="my-4 flex items-center">
            <div className="flex-1 border-t border-border"></div>
            <span className="px-4 text-sm text-text-3">or</span>
            <div className="flex-1 border-t border-border"></div>
          </div>

          <Button
            type="button"
            variant="outline"
            className="w-full"
            onClick={handleGoogleSignIn}
            disabled={loading}
          >
            <svg className="h-4 w-4" aria-hidden="true" viewBox="0 0 24 24">
              <path
                fill="currentColor"
                d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
              />
              <path
                fill="currentColor"
                d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
              />
              <path
                fill="currentColor"
                d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
              />
              <path
                fill="currentColor"
                d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
              />
            </svg>
            Continue with Google
          </Button>
        </div>

        <p className="mt-6 text-sm text-text-3">
          Looking for the game?{' '}
          <Link
            href="/app"
            className="text-foreground underline underline-offset-4"
          >
            Get the app
          </Link>
        </p>
      </div>
    </main>
  )
}
