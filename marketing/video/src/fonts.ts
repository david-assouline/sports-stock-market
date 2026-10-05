import { loadFont } from '@remotion/fonts'
import { staticFile } from 'remotion'

// Onest for everything, as in the app (tabular figures for numbers).
export const fontsReady = Promise.all(
  (
    [
      ['onest-regular.ttf', '400'],
      ['onest-semibold.ttf', '600'],
      ['onest-bold.ttf', '700'],
    ] as const
  ).map(([file, weight]) =>
    loadFont({ family: 'Onest', url: staticFile(`fonts/${file}`), weight })
  )
)

export const font = {
  fontFamily: 'Onest, sans-serif',
  fontVariantNumeric: 'tabular-nums',
} as const
