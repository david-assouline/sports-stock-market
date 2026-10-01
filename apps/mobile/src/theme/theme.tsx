import AsyncStorage from '@react-native-async-storage/async-storage'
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

interface ThemeValue {
  mode: ColorMode
  c: Palette
  setMode: (mode: ColorMode) => void
}

const ThemeContext = createContext<ThemeValue | null>(null)

/** Light first (brand book). Dark is an explicit, persisted choice — not system-driven. */
export function ThemeProvider({ children }: { children: ReactNode }) {
  const [mode, setModeState] = useState<ColorMode>('light')

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY)
      .then((stored) => {
        if (stored === 'light' || stored === 'dark') setModeState(stored)
      })
      .catch(() => {})
  }, [])

  const value = useMemo<ThemeValue>(
    () => ({
      mode,
      c: palette[mode],
      setMode: (next) => {
        setModeState(next)
        AsyncStorage.setItem(STORAGE_KEY, next).catch(() => {})
      },
    }),
    [mode]
  )

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
}

export function useTheme(): ThemeValue {
  const value = useContext(ThemeContext)
  if (!value) throw new Error('useTheme must be used inside ThemeProvider')
  return value
}
