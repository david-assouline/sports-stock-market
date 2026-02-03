import sharp from 'sharp'
import { mkdir } from 'fs/promises'
import { existsSync } from 'fs'

const SOURCE = './src/app/favicon.ico'
const PUBLIC = './public'

const icons = [
  { name: 'icon-192.png', size: 192 },
  { name: 'icon-512.png', size: 512 },
  { name: 'icon-512-maskable.png', size: 512, maskable: true },
  { name: 'apple-touch-icon.png', size: 180 },
]

async function generateIcons() {
  console.log('Generating PWA icons from favicon...')

  for (const icon of icons) {
    const outputPath = `${PUBLIC}/${icon.name}`

    if (icon.maskable) {
      // Maskable icon needs padding - safe zone is inner 80%
      // So we resize to 80% of target and add 10% padding on each side
      const innerSize = Math.round(icon.size * 0.7)
      const padding = Math.round((icon.size - innerSize) / 2)

      await sharp(SOURCE)
        .resize(innerSize, innerSize, { fit: 'contain', background: '#000000' })
        .extend({
          top: padding,
          bottom: padding,
          left: padding,
          right: padding,
          background: '#000000',
        })
        .png()
        .toFile(outputPath)
    } else {
      await sharp(SOURCE)
        .resize(icon.size, icon.size, { fit: 'contain', background: '#000000' })
        .png()
        .toFile(outputPath)
    }

    console.log(`  Created ${icon.name}`)
  }

  console.log('Done!')
}

generateIcons().catch(console.error)
