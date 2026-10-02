import type { ColorMode } from '@sporty/brand'

/** Restore before mounting screens; corrupt/missing preferences use light. */
export async function restoreColorMode(
  read: () => Promise<string | null>,
  apply: (mode: ColorMode) => Promise<void>
): Promise<ColorMode> {
  const stored = await read().catch(() => null)
  const mode = stored === 'dark' ? 'dark' : 'light'
  // A native appearance failure must not strand the app on its splash screen.
  await apply(mode).catch(() => {})
  return mode
}
