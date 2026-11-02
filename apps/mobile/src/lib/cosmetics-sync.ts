import { useEffect, useRef } from 'react'

import { fetchShop, setMyEffect } from '@/lib/cosmetics'
import { useTheme } from '@/theme/theme'

/**
 * Applies what the signed-in player wears from the Shop (the Midnight theme,
 * the sale effect) once per sign-in, and takes it off at sign-out. `userId`
 * is null when signed out and undefined while that isn't known yet.
 */
export function useCosmeticsSync(userId: string | null | undefined) {
  const { setVariant } = useTheme()
  // The setter changes with the theme; the sync runs once per sign-in.
  const setVariantRef = useRef(setVariant)
  useEffect(() => {
    setVariantRef.current = setVariant
  })
  useEffect(() => {
    if (userId === undefined) return
    if (userId === null) {
      setVariantRef.current('standard')
      setMyEffect(null)
      return
    }
    let active = true
    fetchShop()
      .then((shop) => {
        if (!active) return
        setVariantRef.current(
          shop.equipped.theme === 'theme-midnight' ? 'midnight' : 'standard'
        )
        setMyEffect(shop.equipped.effect ?? null)
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [userId])
}
