// Génère les images dérivées à partir des originaux (jamais modifiés) :
//   assets/originals/logo-jamtonic.png -> public/brand/logo.png + icônes PWA
//   assets/originals/hero-bar.png      -> public/brand/hero-bar.webp (sans les bulles peintes)
//   les deux                           -> src/app/opengraph-image.png (image de partage)
import sharp from 'sharp'
import { mkdir } from 'node:fs/promises'

const NIGHT = '#063B50'
const logoSrc = 'assets/originals/logo-jamtonic.png'
const heroSrc = 'assets/originals/hero-bar.png'

await mkdir('public/brand', { recursive: true })
await mkdir('public/icons', { recursive: true })

// Logo : marges transparentes rognées, largeur 1200.
const logo = await sharp(logoSrc).trim().resize({ width: 1200 }).png({ compressionLevel: 9 }).toBuffer()
await sharp(logo).toFile('public/brand/logo.png')

// Bulles peintes au-dessus du verre dans l'original (centre et rayon en pixels, marge comprise).
// Elles sont effacées des images dérivées : seules les bulles animées du site restent.
const PAINTED_BUBBLES = [
  { x: 1406, y: 210, r: 38 },
  { x: 1464, y: 266, r: 28 },
  { x: 1430, y: 302, r: 16 },
]

/** Efface les bulles en prolongeant le fond flou vers l'intérieur (diffusion de Laplace). */
async function heroWithoutBubbles() {
  const { data, info } = await sharp(heroSrc).removeAlpha().raw().toBuffer({ resolveWithObject: true })
  const { width, height, channels } = info
  const px = Float32Array.from(data)
  const masked = []
  for (const b of PAINTED_BUBBLES) {
    for (let y = b.y - b.r; y <= b.y + b.r; y++) {
      for (let x = b.x - b.r; x <= b.x + b.r; x++) {
        if ((x - b.x) ** 2 + (y - b.y) ** 2 <= b.r ** 2) masked.push(y * width + x)
      }
    }
  }
  const cells = [...new Set(masked)]
  for (const i of cells) for (let c = 0; c < channels; c++) px[i * channels + c] = 40
  for (let pass = 0; pass < 800; pass++) {
    for (const i of cells) {
      for (let c = 0; c < channels; c++) {
        const mean =
          (px[(i - 1) * channels + c] +
            px[(i + 1) * channels + c] +
            px[(i - width) * channels + c] +
            px[(i + width) * channels + c]) /
          4
        const o = i * channels + c
        px[o] += 1.8 * (mean - px[o]) // sur-relaxation : converge bien plus vite
      }
    }
  }
  const out = Buffer.from(Uint8ClampedArray.from(px))
  return sharp(out, { raw: { width, height, channels } }).png().toBuffer()
}
const hero = await heroWithoutBubbles()

// Hero : même cadrage, format léger.
await sharp(hero).webp({ quality: 80 }).toFile('public/brand/hero-bar.webp')
await sharp(hero).resize({ width: 960 }).webp({ quality: 72 }).toFile('public/brand/hero-bar-960.webp')

// Icônes : logo centré sur fond bleu nuit.
async function icon(size, ratio, file) {
  const inner = await sharp(logo).resize({ width: Math.round(size * ratio) }).toBuffer()
  await sharp({ create: { width: size, height: size, channels: 4, background: NIGHT } })
    .composite([{ input: inner, gravity: 'centre' }])
    .png()
    .toFile(file)
}
await icon(192, 0.86, 'public/icons/icon-192.png')
await icon(512, 0.86, 'public/icons/icon-512.png')
await icon(512, 0.62, 'public/icons/icon-maskable-512.png') // zone sûre des icônes masquables
await icon(180, 0.84, 'public/icons/apple-touch-icon.png')
await icon(64, 0.92, 'src/app/icon.png')

// Image de partage (Open Graph, 1200 × 630) : fond du hero assombri, logo centré.
const veil = await sharp({ create: { width: 1200, height: 630, channels: 4, background: { r: 2, g: 26, b: 36, alpha: 0.55 } } })
  .png()
  .toBuffer()
const ogLogo = await sharp(logo).resize({ width: 620 }).toBuffer()
await sharp(hero)
  .resize({ width: 1200, height: 630, fit: 'cover' })
  .composite([{ input: veil }, { input: ogLogo, gravity: 'centre' }])
  .png({ compressionLevel: 9, palette: true, quality: 90 })
  .toFile('src/app/opengraph-image.png')

console.log('Assets générés dans public/brand, public/icons et src/app/icon.png')
