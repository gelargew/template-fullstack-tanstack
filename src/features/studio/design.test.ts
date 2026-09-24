import { describe, expect, it } from 'vitest'
import { defaultComposition, settingsSchema, sizeSchema } from '@/db/schema/studio'
import { buildBannerSvg, compositionMetrics, SIZE_PRESETS, wrapText } from './design'

describe('banner layout', () => {
  it('keeps normal copy inside safe areas for every preset', () => {
    for (const size of SIZE_PRESETS) {
      const metrics = compositionMetrics(size, {
        ...defaultComposition,
        headline: 'Langkah kecil. Kemungkinan besar.',
        subtitle: 'Wujudkan ide untuk hari yang lebih baik.',
        cta: 'Jelajahi sekarang',
      })
      expect(metrics.issues, size.label).toEqual([])
      expect(metrics.y).toBeGreaterThan(metrics.pad * 2.6)
    }
  })
  it('flags overflow instead of silently clipping long copy', () => {
    const result = compositionMetrics(
      { width: 240, height: 240 },
      {
        ...defaultComposition,
        headline: 'W'.repeat(160),
        subtitle: 'W'.repeat(240),
        cta: 'Learn more',
      },
    )
    expect(result.issues.length).toBeGreaterThan(0)
  })
  it('escapes markup and preserves literal text', () => {
    const svg = buildBannerSvg(
      { width: 1080, height: 1080 },
      { ...defaultComposition, headline: '<script>&hello' },
      null,
      'data:image/svg+xml;base64,AAA',
    )
    expect(svg).not.toContain('<script>')
    expect(svg).toContain('&lt;script&gt;&amp;')
    expect(svg).toContain('hello')
    expect(svg).toContain('width="1080" height="1080"')
  })
  it('wraps long unbroken strings without dropping characters', () => {
    expect(wrapText('abcdefghijklmnopqrstuvwxyz', 8).join('')).toBe('abcdefghijklmnopqrstuvwxyz')
  })
  it('rejects unbounded dimensions and duplicate formats', () => {
    expect(sizeSchema.safeParse({ width: 100000, height: 1080 }).success).toBe(false)
    expect(
      settingsSchema.safeParse({
        sizes: [
          { width: 1080, height: 1080 },
          { width: 1080, height: 1080 },
        ],
        referenceIds: [],
        artworkId: null,
        composition: defaultComposition,
        overrides: {},
      }).success,
    ).toBe(false)
  })
})
