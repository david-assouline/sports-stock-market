'use client'

import { useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { Capacitor } from '@capacitor/core'

export function CapacitorAuthListener() {
  const router = useRouter()

  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return

    let cleanup: (() => void) | null = null

    async function setup() {
      const { App } = await import('@capacitor/app')
      const { Browser } = await import('@capacitor/browser')
      const { createClient } = await import('@/lib/supabase/client')

      // Close any browser left open from a previous session
      await Browser.close().catch(() => {})

      const urlListener = await App.addListener(
        'appUrlOpen',
        async ({ url }) => {
          if (!url.includes('auth/callback')) return

          await Browser.close()

          const urlObj = new URL(url)
          const code = urlObj.searchParams.get('code')
          const error = urlObj.searchParams.get('error')

          if (error) {
            router.push('/sign-in?error=auth_callback_error')
            return
          }

          if (code) {
            const supabase = createClient()
            await supabase.auth.exchangeCodeForSession(code)
            router.push('/dashboard')
            router.refresh()
          }
        }
      )

      cleanup = () => urlListener.remove()
    }

    setup()

    return () => {
      cleanup?.()
    }
  }, [router])

  return null
}
