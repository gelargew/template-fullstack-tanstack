import { writeFile } from 'node:fs/promises'
import sharp from 'sharp'
import { defaultComposition } from '../src/db/schema/studio'
import { renderBanner } from '../src/server/studio/render'

const entries = []
for (const [row, purpose] of (['promo', 'product', 'education'] as const).entries()) {
  for (const [col, size] of [
    { width: 1080, height: 1080 },
    { width: 1080, height: 1920 },
    { width: 1920, height: 1080 },
  ].entries()) {
    const data = await renderBanner(
      size,
      {
        ...defaultComposition,
        purpose,
        headline: purpose === 'education' ? 'Kenali modus penipuan' : 'Kemudahan setiap hari',
        subtitle: 'Bersama myBCA',
        offer: purpose === 'promo' ? '20%' : '',
        details: '1–30 September',
        cta: 'Lihat detail',
      },
      null,
      'png',
    )
    await writeFile(`artifacts/purpose-review/${purpose}-${size.width}x${size.height}.png`, data)
    entries.push({
      input: await sharp(data)
        .resize(360, 380, { fit: 'contain', background: '#dce7ef' })
        .png()
        .toBuffer(),
      left: col * 380 + 10,
      top: row * 400 + 10,
    })
  }
}
await sharp({ create: { width: 1140, height: 1200, channels: 3, background: '#dce7ef' } })
  .composite(entries)
  .png()
  .toFile('artifacts/purpose-review/contact-sheet.png')
