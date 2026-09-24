import type { BannerPurpose, ProjectSettings } from '@/db/schema/studio'

export const PURPOSES = [
  {
    id: 'promo',
    label: 'Promo & Penawaran',
    description: 'Make the offer stand out.',
    example: 'Cashback QRIS myBCA',
    direction:
      'Offer-led composition with supporting lifestyle or merchant-related objects. Leave the offer to editable typography.',
  },
  {
    id: 'product',
    label: 'Produk & Fitur',
    description: 'Introduce a benefit or feature.',
    example: 'Kemudahan myBCA',
    direction:
      'A clear product hero or natural lifestyle scene demonstrating the benefit. Use supplied product assets faithfully; never invent app interfaces, cards, logos or readable screens.',
  },
  {
    id: 'education',
    label: 'Edukasi & Keamanan',
    description: 'Explain, guide, or raise awareness.',
    example: 'Kenali modus penipuan',
    direction:
      'One clear explanatory illustration of the topic, with restrained alert accents where relevant. Avoid frightening imagery and decorative clutter.',
  },
  {
    id: 'event',
    label: 'Event & Aktivasi',
    description: 'Invite people to take part.',
    example: 'Temukan pilihan di BCA Expo',
    direction:
      'An inviting event scene with a strong focal attraction. Event name, dates and venue are composed separately.',
  },
  {
    id: 'service',
    label: 'Informasi Layanan',
    description: 'Communicate an important update.',
    example: 'Jadwal layanan cabang',
    direction:
      'A calm, minimal banking-service illustration. Prioritize clarity and reserve generous space for the service announcement.',
  },
  {
    id: 'brand',
    label: 'Brand & Awareness',
    description: 'Express a memorable idea.',
    example: 'Langkah menuju kemungkinan',
    direction:
      'Expressive, warm brand storytelling through lifestyle photography or restrained illustration, with one memorable focal subject.',
  },
] as const

export function inferPurpose(brief: string): BannerPurpose {
  // Explicit communication intent takes precedence over product and seasonal context.
  if (
    /\b(penipuan|phishing|awas modus|keamanan|edukasi|tutorial|tips|panduan|fraud|security|how to)\b/i.test(
      brief,
    )
  )
    return 'education'
  if (
    /\b(pemeliharaan|maintenance|gangguan|operasional|service notice|jadwal layanan|layanan cabang)\b/i.test(
      brief,
    )
  )
    return 'service'
  if (/\b(cashback|diskon|discount|promo|penawaran|potongan|offer|voucher)\b/i.test(brief))
    return 'promo'
  if (/\b(expo|event|acara|pameran|webinar|festival|aktivasi)\b/i.test(brief)) return 'event'
  if (/\b(fitur|feature|produk|product|mybca|qris|kartu kredit|tabungan|smartwatch)\b/i.test(brief))
    return 'product'
  return 'brand'
}
export function resolvePurpose(
  brief: string,
  selection: ProjectSettings['purpose'],
): BannerPurpose {
  return selection === 'auto' ? inferPurpose(brief) : (selection ?? 'brand')
}
export function resolveSettings(brief: string, settings: ProjectSettings): ProjectSettings {
  const purpose = resolvePurpose(brief, settings.purpose)
  return {
    ...settings,
    composition: { ...settings.composition, purpose },
    overrides: Object.fromEntries(
      Object.entries(settings.overrides).map(([key, c]) => [key, { ...c, purpose }]),
    ),
  }
}
export function purposeDirection(purpose: BannerPurpose) {
  const placement =
    purpose === 'brand'
      ? 'Place the focal subject on the center/right. Keep the left 40% and bottom 35% quiet for overlaid copy.'
      : 'Keep the complete subject near the center of the artwork with breathing room. The application places artwork in a separate panel beside or above editable copy.'
  return `${PURPOSES.find((p) => p.id === purpose)!.direction}\n${placement} Do not include text or invented offer amounts, dates, rates or eligibility claims.`
}
