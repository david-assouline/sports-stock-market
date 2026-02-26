'use client'

import { useEffect } from 'react'
import { Capacitor } from '@capacitor/core'

/**
 * On native, intercepts all target="_blank" anchor clicks and opens them
 * via @capacitor/browser (Chrome Custom Tab) instead of letting the WebView
 * hand them to the system browser unmanaged.
 */
export function CapacitorLinkHandler() {
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return

    const handleClick = async (e: MouseEvent) => {
      const anchor = (e.target as Element).closest('a')
      if (!anchor) return

      const href = anchor.getAttribute('href')
      const target = anchor.getAttribute('target')

      if (!href || target !== '_blank') return

      // Only intercept external URLs
      if (href.startsWith('http://') || href.startsWith('https://')) {
        e.preventDefault()
        const { Browser } = await import('@capacitor/browser')
        await Browser.open({ url: href })
      }
    }

    document.addEventListener('click', handleClick, true)
    return () => document.removeEventListener('click', handleClick, true)
  }, [])

  return null
}
