// Brand book v1.0 "Home Colors+" — the single source of design tokens for the
// mobile app and the marketing site. Values mirror the Brand Book canvas.

export type ColorMode = 'light' | 'dark'

export interface Palette {
  bg: string
  surface: string
  surface2: string
  line: string
  text: string
  text2: string
  text3: string
  ink: string
  onInk: string
  gain: string
  gainSoft: string
  loss: string
  lossSoft: string
  coin: string
  trophy: string
  trophySoft: string
  onTrophy: string
}

export const palette: Record<ColorMode, Palette> = {
  light: {
    bg: '#FFFFFF',
    surface: '#F2F3F6',
    surface2: '#E2E4EA',
    line: '#E2E4EA',
    text: '#0C0E14',
    text2: '#3B404C',
    text3: '#5D6270',
    ink: '#0C0E14',
    onInk: '#FFFFFF',
    gain: '#1A7F36',
    gainSoft: '#E3F4E6',
    loss: '#C2410C',
    lossSoft: '#FBE9E1',
    coin: '#23963F',
    trophy: '#FFD23F',
    trophySoft: '#FFF8DC',
    onTrophy: '#0C0E14',
  },
  dark: {
    bg: '#0C0E14',
    surface: '#171A22',
    surface2: '#1F232D',
    line: '#262A35',
    text: '#F4F5F8',
    text2: '#B4B9C6',
    text3: '#8D93A3',
    ink: '#F4F5F8',
    onInk: '#0C0E14',
    gain: '#7FE38A',
    gainSoft: '#12301A',
    loss: '#FF7A66',
    lossSoft: '#3A1A14',
    coin: '#FFFFFF',
    trophy: '#FFD23F',
    trophySoft: '#3A3212',
    onTrophy: '#0C0E14',
  },
}

/** Brand green: logo only. Never a UI color. */
export const BRAND_GREEN = '#58CF5C'

export const radius = {
  chip: 8,
  avatar: 12,
  button: 16,
  card: 20,
  sheet: 28,
  pill: 999,
} as const

export const space = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
} as const

/** Type scale from the brand book (size / line height / weight / tracking em). */
export const type = {
  display: { size: 64, line: 64, weight: '800', tracking: -0.05 },
  hero: { size: 46, line: 52, weight: '700', tracking: -0.045 },
  title: { size: 28, line: 34, weight: '700', tracking: -0.03 },
  headline: { size: 20, line: 26, weight: '700', tracking: -0.02 },
  body: { size: 16, line: 24, weight: '400', tracking: 0 },
  label: { size: 15, line: 20, weight: '600', tracking: 0 },
  caption: { size: 13, line: 18, weight: '400', tracking: 0 },
  // Small figures (% chips, ranks, chart labels), set in Onest like every number.
  mono: { size: 13, line: 18, weight: '500', tracking: 0 },
  overline: { size: 11, line: 14, weight: '500', tracking: 0.12 },
} as const

export type TypeVariant = keyof typeof type

export const fonts = {
  sans: 'Onest',
  mono: 'Martian Mono',
} as const
