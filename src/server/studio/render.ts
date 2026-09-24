import { mkdir, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { Resvg } from '@resvg/resvg-js'
import sharp from 'sharp'
import type { BannerSize, Composition } from '@/db/schema/studio'
import { buildBannerSvg, compositionMetrics } from '@/features/studio/design'
import { FONT_DATA, LOGO_DATA } from './brand-data'

export async function normalizeImage(bytes: Buffer) {
  const image = sharp(bytes, { limitInputPixels: 24_000_000, animated: false })
  const meta = await image.metadata()
  if (!['png', 'jpeg', 'webp'].includes(meta.format ?? ''))
    throw new Error('Choose a PNG, JPEG or WebP image.')
  const { data, info } = await image
    .rotate()
    .resize(2560, 2560, { fit: 'inside', withoutEnlargement: true })
    .png()
    .toBuffer({ resolveWithObject: true })
  return {
    data: `data:image/png;base64,${data.toString('base64')}`,
    width: info.width,
    height: info.height,
  }
}

const fontDirectory = join(tmpdir(), 'bca-creative-studio-font-v2')
const fontPaths = ['Regular', 'Bold'].map((weight) => join(fontDirectory, `Manrope-${weight}.ttf`))
let fontReady: Promise<void> | undefined
async function prepareFont() {
  if (!fontReady)
    fontReady = (async () => {
      await mkdir(fontDirectory, { recursive: true })
      await Promise.all(
        fontPaths.map((path, index) => writeFile(path, Buffer.from(FONT_DATA[index], 'base64'))),
      )
    })().catch((error) => {
      fontReady = undefined
      throw error
    })
  await fontReady
}

export async function renderBanner(
  size: BannerSize,
  composition: Composition,
  artwork: { data: string; width: number; height: number } | null,
  format: 'png' | 'jpg',
) {
  await prepareFont()
  const metrics = compositionMetrics(size, composition)
  if (metrics.issues.length) throw new Error(metrics.issues[0])
  const svg = buildBannerSvg(
    size,
    composition,
    artwork ? { ...artwork, href: artwork.data } : null,
    LOGO_DATA,
  )
  const png = new Resvg(svg, {
    font: { fontFiles: fontPaths, loadSystemFonts: false, defaultFontFamily: 'Manrope' },
  })
    .render()
    .asPng()
  if (format === 'jpg') return sharp(png).jpeg({ quality: 95 }).toBuffer()
  return Buffer.from(png)
}
