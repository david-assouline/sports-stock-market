import AsyncStorage from '@react-native-async-storage/async-storage'
import * as SystemUI from 'expo-system-ui'
import { Appearance } from 'react-native'
import { boundedRead } from '@/lib/query-state'
import { restoreColorMode } from '@/theme/restore-theme'
import { palette, type ColorMode, type Palette } from '@sporty/brand'
import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'

const STORAGE_KEY = 'sporty.colorMode'
const VARIANT_KEY = 'sporty.themeVariant'

/** Shop themes. Midnight is a true-black take on dark mode. */
export type ThemeVariant = 'standard' | 'midnight'

const MIDNIGHT: Palette = {
  ...palette.dark,
  bg: '#000000',
  surface: '#0E1015',
  surface2: '#171A21',
  line: '#1E222B',
  onInk: '#000000',
}

const paletteFor = (mode: ColorMode, variant: ThemeVariant) =>
  mode === 'dark' && variant === 'midnight' ? MIDNIGHT : palette[mode]

async function applyNativeTheme(mode: ColorMode) {
  Appearance.setColorScheme(mode)
  await SystemUI.setBackgroundColorAsync(palette[mode].bg)
}

interface ThemeValue {
  mode: ColorMode
  c: Palette
  setMode: (mode: ColorMode) => void
  variant: ThemeVariant
  /** Equipping Midnight also switches to dark, where it applies. */
  setVariant: (variant: ThemeVariant) => void
}

const ThemeContext = createContext<ThemeValue | null>(null)

/** Light first (brand book). Dark is an explicit, persisted choice — not system-driven. */
export function ThemeProvider({ children }: { children: ReactNode }) {
  const [mode, setModeState] = useState<ColorMode | null>(null)
  const [variant, setVariantState] = useState<ThemeVariant>('standard')

  useEffect(() => {
    let mounted = true
    void restoreColorMode(
      () => boundedRead(() => AsyncStorage.getItem(STORAGE_KEY), 2000),
      (next) => boundedRead(() => applyNativeTheme(next), 2000)
    ).then((next) => {
      if (mounted) setModeState(next)
    })
    AsyncStorage.getItem(VARIANT_KEY)
      .then((v) => {
        if (mounted && v === 'midnight') setVariantState('midnight')
      })
      .catch(() => {})
    return () => {
      mounted = false
    }
  }, [])

  const value = useMemo<ThemeValue>(() => {
    const setMode = (next: ColorMode) => {
      void applyNativeTheme(next).catch(() => {})
      setModeState(next)
      AsyncStorage.setItem(STORAGE_KEY, next).catch(() => {})
    }
    return {
      mode: mode ?? 'light',
      c: paletteFor(mode ?? 'light', variant),
      setMode,
      variant,
      setVariant: (next) => {
        setVariantState(next)
        AsyncStorage.setItem(VARIANT_KEY, next).catch(() => {})
        if (next === 'midnight') setMode('dark')
      },
    }
  }, [mode, variant])

  if (!mode) return null
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
}

export function useTheme(): ThemeValue {
  const value = useContext(ThemeContext)
  if (!value) throw new Error('useTheme must be used inside ThemeProvider')
  return value
}
