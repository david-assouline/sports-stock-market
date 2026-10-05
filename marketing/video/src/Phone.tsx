import { Img, interpolate, staticFile, useCurrentFrame, Easing } from 'remotion'

// Real app screenshots (1206x2622 from the iOS simulator), shown in a
// rounded frame that pans/zooms toward what the voice is talking about.
const SRC_W = 1206
const SRC_H = 2622

export interface Focus {
  /** Size of the whole phone frame (1 = 860px wide). The screenshot always
   * fills the frame's width, so zooming never crops the sides of the app. */
  scale: number
  /** Point of the screenshot (0-1) kept at the frame's centre line. */
  y: number
}

export function Phone({
  src,
  from,
  to,
  durationInFrames,
  width = 860,
  height = 1100,
}: {
  src: string
  from: Focus
  to: Focus
  durationInFrames: number
  width?: number
  height?: number
}) {
  const frame = useCurrentFrame()
  const p = interpolate(frame, [0, durationInFrames], [0, 1], {
    extrapolateRight: 'clamp',
    easing: Easing.inOut(Easing.cubic),
  })
  const scale = interpolate(p, [0, 1], [from.scale, to.scale])
  const fy = interpolate(p, [0, 1], [from.y, to.y])
  const imgH = (width / SRC_W) * SRC_H
  const top = Math.min(0, Math.max(height - imgH, height / 2 - fy * imgH))
  return (
    <div
      style={{
        width,
        height,
        borderRadius: 64,
        overflow: 'hidden',
        position: 'relative',
        background: '#FFFFFF',
        boxShadow: '0 30px 80px rgba(12,14,20,0.25)',
        transform: `scale(${scale})`,
        transformOrigin: 'top center',
      }}
    >
      <Img
        src={staticFile(`screens/${src}`)}
        style={{ position: 'absolute', width, height: imgH, left: 0, top }}
      />
    </div>
  )
}
