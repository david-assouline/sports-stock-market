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

async function applyNativeTheme(mode: ColorMode) {
  Appearance.setColorScheme(mode)
  await SystemUI.setBackgroundColorAsync(palette[mode].bg)
}

interface ThemeValue {
  mode: ColorMode
  c: Palette
  setMode: (mode: ColorMode) => void
}

const ThemeContext = createContext<ThemeValue | null>(null)

/** Light first (brand book). Dark is an explicit, persisted choice — not system-driven. */
export function ThemeProvider({ children }: { children: ReactNode }) {
  const [mode, setModeState] = useState<ColorMode | null>(null)

  useEffect(() => {
    let mounted = true
    void restoreColorMode(
      () => boundedRead(() => AsyncStorage.getItem(STORAGE_KEY), 2000),
      (next) => boundedRead(() => applyNativeTheme(next), 2000)
    ).then((next) => {
      if (mounted) setModeState(next)
    })
    return () => {
      mounted = false
    }
  }, [])

  const value = useMemo<ThemeValue>(
    () => ({
      mode: mode ?? 'light',
      c: palette[mode ?? 'light'],
      setMode: (next) => {
        void applyNativeTheme(next).catch(() => {})
        setModeState(next)
        AsyncStorage.setItem(STORAGE_KEY, next).catch(() => {})
      },
    }),
    [mode]
  )

  if (!mode) return null
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
}

export function useTheme(): ThemeValue {
  const value = useContext(ThemeContext)
  if (!value) throw new Error('useTheme must be used inside ThemeProvider')
  return value
}
