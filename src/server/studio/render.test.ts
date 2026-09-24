import sharp from 'sharp'
import { describe, expect, it } from 'vitest'
import { defaultComposition } from '@/db/schema/studio'
import { normalizeImage, renderBanner } from './render'

describe('image rendering', () => {
  it('renders the actual bold font instead of the variable-font default weight', async () => {
    const png = await renderBanner(
      { width: 1080, height: 1080 },
      { ...defaultComposition, showLogo: false, headline: 'MMMM' },
      null,
      'png',
    )
    const pixels = await sharp(png).removeAlpha().raw().toBuffer()
    let whiteTextPixels = 0
    for (let i = 0; i < pixels.length; i += 3) {
      if (pixels[i] > 240 && pixels[i + 1] > 240 && pixels[i + 2] > 240) whiteTextPixels++
    }
    // Four bold glyphs occupy over 4,000 pixels. The variable-font fallback
    // rendered the lightest weight, which has far less stroke coverage.
    expect(whiteTextPixels).toBeGreaterThan(4000)
  })

  it('exports exact pixels, with visible text and brand layers', async () => {
    const size = { width: 1080, height: 1350 }
    const empty = await renderBanner(size, { ...defaultComposition, showLogo: false }, null, 'png')
    const result = await renderBanner(
      size,
      { ...defaultComposition, headline: 'Bersama, lebih baik.', cta: 'Mulai sekarang' },
      null,
      'png',
    )
    const meta = await sharp(result).metadata()
    expect([meta.width, meta.height, meta.format]).toEqual([1080, 1350, 'png'])
    expect(result.equals(empty)).toBe(false)
    const textRegion = { left: 60, top: 800, width: 850, height: 450 }
    const original = await sharp(empty).extract(textRegion).raw().toBuffer()
    const rendered = await sharp(result).extract(textRegion).raw().toBuffer()
    expect(rendered.equals(original)).toBe(false)
  })
  it('embeds artwork in the output and exports JPEG', async () => {
    const source = await sharp({
      create: { width: 900, height: 600, channels: 3, background: '#f22112' },
    })
      .png()
      .toBuffer()
    const artwork = await normalizeImage(source)
    const jpeg = await renderBanner(
      { width: 1200, height: 628 },
      { ...defaultComposition, showLogo: false },
      artwork,
      'jpg',
    )
    const meta = await sharp(jpeg).metadata()
    expect([meta.width, meta.height, meta.format]).toEqual([1200, 628, 'jpeg'])
    const pixel = await sharp(jpeg)
      .extract({ left: 600, top: 300, width: 1, height: 1 })
      .raw()
      .toBuffer()
    expect(pixel[0]).toBeGreaterThan(220)
    expect(pixel[2]).toBeLessThan(40)
  })
  it('rejects non-raster input even when passed as image bytes', async () => {
    await expect(
      normalizeImage(
        Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"/>'),
      ),
    ).rejects.toThrow()
  })
})
