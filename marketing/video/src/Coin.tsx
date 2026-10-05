import { Img, staticFile } from 'remotion'

/** Flat hex-S coin glyph, 0.8em high before the number (brand rule). */
export function Coin({
  white = false,
  size,
}: {
  white?: boolean
  size: number
}) {
  return (
    <Img
      src={staticFile(`brand/${white ? 'coin-white' : 'coin-green'}.svg`)}
      style={{
        height: size * 0.8,
        width: 'auto',
        marginRight: size * 0.08,
        transform: `translateY(${size * 0.06}px)`,
      }}
    />
  )
}
