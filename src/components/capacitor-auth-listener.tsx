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

      const listener = await App.addListener('appUrlOpen', async ({ url }) => {
        if (!url.includes('/auth/callback')) return

        await Browser.close()

        const code = new URL(url).searchParams.get('code')
        if (code) {
          const supabase = createClient()
          await supabase.auth.exchangeCodeForSession(code)
          router.push('/dashboard')
          router.refresh()
        }
      })

      cleanup = () => listener.remove()
    }

    setup()

    return () => {
      cleanup?.()
    }
  }, [router])

  return null
}
