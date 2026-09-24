import { describe, expect, it } from 'vitest'
import { defaultComposition, defaultSettings, settingsSchema } from '@/db/schema/studio'
import { buildBannerSvg, compositionMetrics, SIZE_PRESETS } from './design'
import { inferPurpose, PURPOSES, resolveSettings } from './purpose'

describe('purpose-aware banners', () => {
  it.each([
    ['Promo cashback QRIS myBCA untuk Ramadan', 'promo'],
    ['Edukasi penipuan promo palsu myBCA', 'education'],
    ['Jadwal layanan cabang selama Lebaran', 'service'],
    ['BCA Expo di Jakarta', 'event'],
    ['Fitur smartwatch myBCA', 'product'],
    ['Selamat Idulfitri', 'brand'],
  ])('interprets %s as %s', (brief, purpose) => expect(inferPurpose(brief)).toBe(purpose))

  it('respects explicit choice and propagates it to size overrides without changing copy', () => {
    const result = resolveSettings('Promo cashback', {
      ...defaultSettings,
      purpose: 'product',
      overrides: { '1080x1920': { ...defaultComposition, headline: 'Keep these words' } },
    })
    expect(result.composition.purpose).toBe('product')
    expect(result.overrides['1080x1920']).toMatchObject({
      purpose: 'product',
      headline: 'Keep these words',
    })
    expect(result.composition.offer).toBeUndefined()
    expect(result.composition.details).toBeUndefined()
  })
  it('keeps legacy settings compatible and rejects unknown purposes', () => {
    const { purpose: _, ...legacy } = defaultSettings
    expect(settingsSchema.safeParse(legacy).success).toBe(true)
    expect(resolveSettings('promo', legacy).composition.purpose).toBe('brand')
    expect(settingsSchema.safeParse({ ...defaultSettings, purpose: 'unknown' }).success).toBe(false)
  })
  it('fits representative copy in each purpose and preset and stacks portrait panels', () => {
    for (const purpose of PURPOSES)
      for (const size of SIZE_PRESETS) {
        const c = {
          ...defaultComposition,
          purpose: purpose.id,
          headline: 'Kemudahan setiap hari',
          subtitle: 'Bersama myBCA',
          cta: 'Lihat detail',
          offer: purpose.id === 'promo' ? '20%' : '',
          details: '1–30 September',
        }
        const m = compositionMetrics(size, c)
        expect(m.issues, `${purpose.id} ${size.label}`).toEqual([])
        expect(m.bottom).toBe(size.height > size.width * 1.12)
        const svg = buildBannerSvg(
          size,
          c,
          { href: 'data:image/png;base64,AA==', width: 1536, height: 1024 },
          '',
        )
        expect(svg).toContain('1–30 September')
        expect(svg).not.toContain('NaN')
      }
  })
  it('keeps ordinary headline words intact in a narrow square panel', () => {
    const m = compositionMetrics(
      { width: 1080, height: 1080 },
      { ...defaultComposition, purpose: 'product', headline: 'Kemudahan setiap hari' },
    )
    expect(m.headline).toContain('Kemudahan')
  })
  it('flags overflowing offer and details instead of silently clipping them', () => {
    const m = compositionMetrics(
      { width: 240, height: 240 },
      {
        ...defaultComposition,
        purpose: 'promo',
        offer: 'W'.repeat(40),
        details: 'W'.repeat(160),
        headline: 'W'.repeat(160),
      },
    )
    expect(m.issues.length).toBeGreaterThan(0)
  })
})
