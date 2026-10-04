import sharp from 'sharp'
import { readFile, writeFile } from 'node:fs/promises'

// Preserve the original vector mark and existing icon geometry.
const source = await readFile('public/assets/green-logo.svg')
const logo = await sharp(source).resize(758, 758).png().toBuffer()
const icon = await sharp({
  create: { width: 1024, height: 1024, channels: 3, background: '#FFFFFF' },
})
  .composite([{ input: logo, left: 133, top: 133 }])
  .removeAlpha()
  .png()
  .toBuffer()

await writeFile('apps/mobile/assets/images/icon.png', icon)
await sharp(icon)
  .resize(512, 512)
  .removeAlpha()
  .png()
  .toFile('docs/store-listing/assets/icon.png')
await writeFile('docs/store-listing/assets/source/icon.png', icon)
await sharp({
  create: { width: 1024, height: 1024, channels: 3, background: '#FFFFFF' },
})
  .png()
  .toFile('apps/mobile/assets/images/android-icon-background.png')
