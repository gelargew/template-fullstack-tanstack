import assert from 'node:assert/strict'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { createORPCClient } from '@orpc/client'
import { RPCLink } from '@orpc/client/fetch'
import { config } from 'dotenv'
import { unzipSync } from 'fflate'
import sharp from 'sharp'
import { defaultSettings, type ProjectSettings } from '../src/db/schema/studio'
import { compositionMetrics, escapeXml } from '../src/features/studio/design'
import { resolveSettings } from '../src/features/studio/purpose'
import type { AppRouterClient } from '../src/server/router'

// User-requested sample batch: 20 real billable image generations through the app.
// Resume with the same output directory; completed projects are never regenerated.
config({ path: ['.env.local', '.env'], quiet: true })
const base = process.env.SAMPLE_APP_URL ?? 'http://localhost:3000'
const output = resolve(process.argv[2] ?? 'artifacts/banner-samples-20')
const samples: {
  name: string
  brief: string
  headline: string
  subtitle: string
  cta: string
  offer?: string
  details?: string
  purpose: ProjectSettings['purpose']
  reference?: number
}[] = [
  {
    name: 'Coffee break',
    purpose: 'auto',
    brief: 'Promo kopi dengan QRIS myBCA. Hangat, biru, minimal.',
    headline: 'Rehat sejenak.',
    subtitle: 'Nikmati waktu untuk diri sendiri.',
    offer: '20%',
    details: 'Contoh promo · bukan penawaran berlaku',
    cta: 'Lihat contoh',
  },
  {
    name: 'Everyday convenience',
    purpose: 'auto',
    brief: 'Kenalkan kemudahan myBCA dalam keseharian.',
    headline: 'Hari terasa mudah.',
    subtitle: 'Temani langkah Anda bersama myBCA.',
    cta: 'Kenali myBCA',
  },
  {
    name: 'Recognize phishing',
    purpose: 'auto',
    brief: 'Edukasi phishing. Jangan klik tautan mencurigakan.',
    headline: 'Cek sebelum klik.',
    subtitle: 'Kenali pesan dan tautan mencurigakan.',
    cta: 'Pelajari caranya',
  },
  {
    name: 'Weekend exhibition',
    purpose: 'event',
    brief:
      'A welcoming banking lifestyle exhibition. Indonesian visitors, elegant blue arches, contemporary indoor venue. Show one couple exploring a spacious event, warm natural lighting, clean architecture, restrained ice-blue accents. No signage or readable screens. The scene must remain recognizable in a small artwork panel.',
    headline: 'Temukan inspirasi.',
    subtitle: 'Ruang untuk ide dan kemungkinan baru.',
    details: 'Contoh acara · Jakarta · 12 Oktober',
    cta: 'Lihat agenda',
  },
  {
    name: 'Branch schedule',
    purpose: 'auto',
    brief:
      'Informasi jadwal layanan cabang pada masa liburan. Ilustrasi fasad cabang bank yang bersih, kalender abstrak tanpa angka, dan suasana tenang. Palet putih dan biru BCA, bentuk arsitektur sederhana, tanpa antrean dan tanpa tulisan. Komunikasi mengutamakan kejelasan, bukan promosi.',
    headline: 'Rencanakan kunjungan.',
    subtitle: 'Periksa jadwal cabang sebelum berangkat.',
    details: 'Contoh informasi · cek jadwal resmi',
    cta: 'Cek informasi',
  },
  {
    name: 'New possibilities',
    purpose: 'brand',
    brief: 'Kemungkinan baru. Biru, optimistis, kota modern.',
    headline: 'Mulai dari langkah kecil.',
    subtitle: 'Buka ruang untuk kemungkinan baru.',
    cta: 'Temukan inspirasi',
  },
  {
    name: 'Travel inspiration',
    purpose: 'promo',
    brief:
      'Create an aspirational travel promotion visual: a premium navy carry-on suitcase beside a folded linen hat, with abstract airport windows and a soft sunrise. Balanced still-life photography, subtle sky-blue reflections and one warm accent. Keep all objects unbranded and fully visible. No passports, bank cards, tickets, prices or lettering.',
    headline: 'Saatnya menjelajah.',
    subtitle: 'Siapkan cerita untuk perjalanan berikutnya.',
    offer: '15%',
    details: 'Contoh promo · bukan penawaran berlaku',
    cta: 'Lihat contoh',
  },
  {
    name: 'Smartwatch lifestyle',
    purpose: 'product',
    brief: 'Visual fitur myBCA di smartwatch. Gaya hidup aktif, modern.',
    headline: 'Dekat di pergelangan.',
    subtitle: 'Kenali myBCA on Smartwatch.',
    cta: 'Pelajari fitur',
  },
  {
    name: 'Protect private codes',
    purpose: 'auto',
    brief:
      'Edukasi keamanan: jaga PIN dan OTP tetap rahasia. Satu ilustrasi perisai transparan biru melindungi gembok, dengan potongan bentuk pesan abstrak tanpa tulisan di latar. Nuansa menenangkan dan mudah dipahami, bukan menakutkan. Hindari tokoh penjahat, angka, huruf, dan antarmuka aplikasi palsu.',
    headline: 'Rahasia tetap rahasia.',
    subtitle: 'Jangan bagikan PIN dan OTP Anda.',
    cta: 'Kenali tips aman',
  },
  {
    name: 'Family togetherness',
    purpose: 'brand',
    brief:
      'An authentic Indonesian family sharing a relaxed afternoon at home. Two adults and a child, natural expressions, modern warm interior with navy textiles and pale blue furnishings. Editorial lifestyle photography with soft window light. Avoid exaggerated poses. Leave left and lower space quiet for a short brand message.',
    headline: 'Dekat dalam setiap cerita.',
    subtitle: 'Untuk momen yang berarti.',
    cta: '',
  },
  {
    name: 'Coffee reference variation',
    purpose: 'promo',
    reference: 0,
    brief: 'Gunakan referensi kopi ini. Buat suasana pagi lebih segar untuk promo QRIS.',
    headline: 'Pagi punya cerita.',
    subtitle: 'Awali hari dengan pilihan favorit.',
    offer: '10%',
    details: 'Contoh promo · bukan penawaran berlaku',
    cta: 'Lihat contoh',
  },
  {
    name: 'Digital everyday reference',
    purpose: 'product',
    reference: 1,
    brief:
      'Use the reference as a visual starting point for everyday myBCA convenience. Preserve the subject language and blue palette, but create a distinct composition with brighter natural daylight and more breathing room. If a device is present, leave the screen abstract and unlettered; do not invent a UI. Focus on a single approachable lifestyle moment.',
    headline: 'Sederhana setiap hari.',
    subtitle: 'Kenali kemudahan bersama myBCA.',
    cta: 'Jelajahi fitur',
  },
  {
    name: 'Fake ads awareness',
    purpose: 'auto',
    reference: 2,
    brief: 'Edukasi iklan palsu. Ikuti gaya referensi, buat lebih sederhana.',
    headline: 'Jangan mudah percaya.',
    subtitle: 'Periksa sumber sebelum mengikuti penawaran.',
    cta: 'Kenali modusnya',
  },
  {
    name: 'Creative gathering',
    purpose: 'event',
    reference: 3,
    brief:
      'Reinterpret the supplied event artwork for a small creative community gathering. Retain refined blue architectural forms, but use a more intimate scale, three or four adult attendees, a welcoming seating area, and warm pendant lighting. No stage lettering, fake logos, signs, or screenshots. Make the focal group readable across portrait and wide formats.',
    headline: 'Ide bertemu peluang.',
    subtitle: 'Berbagi cerita, membuka perspektif.',
    details: 'Contoh acara · Bandung · 19 Oktober',
    cta: 'Lihat agenda',
  },
  {
    name: 'Holiday branch reminder',
    purpose: 'service',
    reference: 4,
    brief: 'Jadwal layanan cabang. Gunakan referensi, nuansa liburan yang tenang.',
    headline: 'Cek sebelum berangkat.',
    subtitle: 'Pastikan jadwal layanan cabang tujuan.',
    details: 'Contoh informasi · cek jadwal resmi',
    cta: 'Cek informasi',
  },
  {
    name: 'Future city reference',
    purpose: 'brand',
    reference: 5,
    brief:
      'Use the visual vocabulary of the reference to imagine a greener Indonesian city. Add restrained foliage, generous pedestrian space, and subtle warm sunlight while preserving the navy, white and ice-blue palette. Clean architectural illustration with one focal building and a few human-scale details. Keep the left and bottom quiet for copy. No lettering.',
    headline: 'Ruang untuk bertumbuh.',
    subtitle: 'Sambut kemungkinan berikutnya.',
    cta: 'Temukan inspirasi',
  },
  {
    name: 'Travel short reference',
    purpose: 'auto',
    reference: 6,
    brief: 'Promo perjalanan. Referensi koper, latar lebih cerah.',
    headline: 'Cerita baru menanti.',
    subtitle: 'Inspirasi untuk perjalanan Anda.',
    offer: '25%',
    details: 'Contoh promo · bukan penawaran berlaku',
    cta: 'Lihat contoh',
  },
  {
    name: 'Smartwatch detailed reference',
    purpose: 'product',
    reference: 7,
    brief:
      'Create a new product-focused composition inspired by the smartwatch reference. Show an elegant, unbranded watch worn naturally on an adult wrist against a quiet pale-blue background. Preserve plausible anatomy and device proportions. Screen content must be blank or abstract, with no invented app interface. Use premium macro product lighting and keep the entire watch visible.',
    headline: 'Praktis dalam genggaman.',
    subtitle: 'Kenali pengalaman myBCA on Smartwatch.',
    cta: 'Pelajari fitur',
  },
  {
    name: 'Secure data reminder',
    purpose: 'education',
    reference: 8,
    brief: 'Jaga data pribadi. Perisai dari referensi, lebih ramah.',
    headline: 'Jaga yang berharga.',
    subtitle: 'Lindungi data pribadi dan kode rahasia.',
    cta: 'Pelajari tips aman',
  },
  {
    name: 'Seasonal family greeting',
    purpose: 'brand',
    reference: 9,
    brief:
      'Reimagine the supplied family lifestyle reference as a warm seasonal greeting for Idulfitri. Show a natural Indonesian family moment with subtle festive decor, elegant navy and ivory clothing, restrained pale-blue accents, and soft morning light. No commercial offers, fake religious lettering, text, or logos. Preserve warmth and visual authenticity; leave clear space on the left and bottom.',
    headline: 'Hangatnya kebersamaan.',
    subtitle: 'Selamat Hari Raya Idulfitri.',
    cta: '',
  },
]
type Result = {
  index: number
  projectId: string
  requestId?: string
  artworkId?: string
  status: string
  error?: string
  files?: string[]
}
await mkdir(output, { recursive: true })
let results: Result[] = []
try {
  results = JSON.parse(await readFile(join(output, 'progress.json'), 'utf8'))
} catch {
  /* First run. */
}
const save = () => writeFile(join(output, 'progress.json'), JSON.stringify(results, null, 2))
let cookie = ''
const authenticatedFetch: typeof fetch = async (input, init) => {
  const headers = new Headers(init?.headers)
  headers.set('origin', base)
  if (cookie) headers.set('cookie', cookie)
  const response = await fetch(input, { ...init, headers })
  const cookies = response.headers.getSetCookie()
  if (cookies.length) cookie = cookies.map((c) => c.split(';')[0]).join('; ')
  return response
}
const rpc: AppRouterClient = createORPCClient(
  new RPCLink({ url: `${base}/api/orpc`, fetch: authenticatedFetch }),
)
const login = await authenticatedFetch(`${base}/api/auth/sign-in/email`, {
  method: 'POST',
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify({
    email: process.env.SEED_ADMIN_EMAIL ?? 'admin@example.com',
    password: process.env.SEED_ADMIN_PASSWORD ?? 'password1234',
  }),
})
assert.equal(login.status, 200, 'Local admin login failed.')
assert((await rpc.studio.capabilities()).ai, 'AI must be configured.')
await writeFile(join(output, 'briefs.json'), JSON.stringify(samples, null, 2))
for (const [index, sample] of samples.entries()) {
  let result = results.find((r) => r.index === index)
  if (result?.status === 'complete') continue
  console.log(
    JSON.stringify({
      step: index + 1,
      of: samples.length,
      name: sample.name,
      references: sample.reference === undefined ? 0 : 1,
      status: 'starting',
    }),
  )
  try {
    const reference =
      sample.reference === undefined
        ? undefined
        : results.find((r) => r.index === sample.reference)?.artworkId
    if (sample.reference !== undefined) assert(reference, 'Required reference has not completed.')
    if (!result) {
      const settings = resolveSettings(sample.brief, {
        ...structuredClone(defaultSettings),
        purpose: sample.purpose,
        referenceIds: reference ? [reference] : [],
        composition: {
          ...defaultSettings.composition,
          headline: sample.headline,
          subtitle: sample.subtitle,
          cta: sample.cta,
          offer: sample.offer ?? '',
          details: sample.details ?? '',
        },
      })
      for (const size of settings.sizes)
        assert.deepEqual(
          compositionMetrics(size, settings.composition).issues,
          [],
          `Copy does not fit ${sample.name}`,
        )
      const project = await rpc.studio.create({
        name: `Sample ${String(index + 1).padStart(2, '0')} — ${sample.name}`,
        brief: sample.brief,
        settings,
      })
      result = { index, projectId: project.id, status: 'created' }
      results.push(result)
      await save()
    }
    let state = await rpc.studio.get({ id: result.projectId })
    if (
      result.requestId &&
      state.jobs.find((j) => j.id === result!.requestId)?.status === 'running'
    ) {
      for (let wait = 0; wait < 90; wait++) {
        await new Promise((r) => setTimeout(r, 4000))
        state = await rpc.studio.get({ id: result.projectId })
        if (state.jobs.find((j) => j.id === result!.requestId)?.status !== 'running') break
      }
    }
    if (!state.project.settings.artworkId) {
      result.requestId = crypto.randomUUID()
      result.status = 'generating'
      await save()
      await rpc.studio.generate({
        id: result.projectId,
        requestId: result.requestId,
        instruction: '',
      })
      state = await rpc.studio.get({ id: result.projectId })
    }
    const job = state.jobs.find((j) => j.id === result!.requestId)
    assert(state.project.settings.artworkId, job?.error ?? 'No artwork returned.')
    result.artworkId = state.project.settings.artworkId
    await save()
    const folder = join(output, String(index + 1).padStart(2, '0'))
    await mkdir(folder, { recursive: true })
    const media = await authenticatedFetch(`${base}/api/media/${result.artworkId}`)
    assert(media.ok)
    await writeFile(join(folder, 'artwork.png'), Buffer.from(await media.arrayBuffer()))
    const exported = await rpc.studio.export({
      id: result.projectId,
      sizes: ['1080x1080', '1080x1920', '1920x1080'],
      format: 'png',
    })
    const zip = Buffer.from(exported.data, 'base64')
    await writeFile(join(folder, 'banners.zip'), zip)
    const files = unzipSync(zip)
    result.files = []
    for (const [name, bytes] of Object.entries(files)) {
      const dims = name.match(/(\d+)x(\d+)\.png$/)!
      const meta = await sharp(bytes).metadata()
      assert.deepEqual([meta.width, meta.height], [Number(dims[1]), Number(dims[2])])
      const filename = `${dims[1]}x${dims[2]}.png`
      await writeFile(join(folder, filename), bytes)
      result.files.push(`${String(index + 1).padStart(2, '0')}/${filename}`)
    }
    result.status = 'complete'
    delete result.error
    await save()
    console.log(
      JSON.stringify({ step: index + 1, status: 'complete', projectId: result.projectId }),
    )
  } catch (error) {
    if (result) {
      result.status = 'failed'
      result.error = error instanceof Error ? error.message : String(error)
      await save()
    }
    console.log(
      JSON.stringify({
        step: index + 1,
        status: 'failed',
        error: error instanceof Error ? error.message : String(error),
      }),
    )
  }
}
const completed = results.filter((r) => r.status === 'complete')
for (let page = 0; page < 4; page++) {
  const tiles = []
  for (let row = 0; row < 5; row++) {
    const index = page * 5 + row
    const result = completed.find((r) => r.index === index)
    if (!result) continue
    for (const [column, filename] of [
      '1080x1080.png',
      '1080x1920.png',
      '1920x1080.png',
    ].entries()) {
      const input = await sharp(join(output, String(index + 1).padStart(2, '0'), filename))
        .resize(400, 360, { fit: 'contain', background: '#dbe6ef' })
        .png()
        .toBuffer()
      tiles.push({ input, left: column * 420 + 10, top: row * 405 + 35 })
    }
    const label = Buffer.from(
      `<svg width="1260" height="30"><text x="12" y="22" font-family="sans-serif" font-size="18" fill="#073B73">${index + 1}. ${escapeXml(samples[index].name)} · ${samples[index].reference === undefined ? 'No reference' : 'With reference'}</text></svg>`,
    )
    tiles.push({ input: label, left: 0, top: row * 405 })
  }
  await sharp({ create: { width: 1260, height: 2025, channels: 3, background: '#dbe6ef' } })
    .composite(tiles)
    .png()
    .toFile(join(output, `contact-sheet-${page + 1}.png`))
}
const cards = samples
  .map((s, index) => {
    const result = results.find((r) => r.index === index)
    const dir = String(index + 1).padStart(2, '0')
    return `<article><h2>${dir}. ${escapeXml(s.name)}</h2><p>${s.reference === undefined ? 'No reference' : `Reference: sample ${s.reference + 1}`} · ${s.purpose === 'auto' ? 'Auto purpose' : escapeXml(s.purpose ?? 'brand')}</p><p>${escapeXml(s.brief)}</p>${result?.status === 'complete' ? `<div class="previews">${['1080x1080', '1080x1920', '1920x1080'].map((size) => `<a href="${dir}/${size}.png"><img loading="lazy" src="${dir}/${size}.png" alt="${size} banner"/></a>`).join('')}</div><a href="${dir}/banners.zip">Download 3 sizes</a> · <a href="${base}/dashboard/create?id=${result.projectId}">Open project</a>` : `<p>Generation incomplete: ${escapeXml(result?.error ?? 'not started')}</p>`}</article>`
  })
  .join('')
await writeFile(
  join(output, 'index.html'),
  `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>BCA Studio — 20 banner samples</title><style>body{font:16px system-ui;background:#edf5fc;color:#073b73;margin:40px auto;max-width:1250px;padding:20px}article{background:white;border-radius:16px;padding:24px;margin:24px 0}p{line-height:1.6}.previews{display:grid;grid-template-columns:1fr 1fr 1.6fr;gap:20px;align-items:center}.previews img{width:100%;max-height:480px;object-fit:contain}a{color:#005caa}@media(max-width:650px){.previews{grid-template-columns:1fr}}</style><h1>20 banner explorations</h1><p>${completed.length}/20 complete · 3 sizes per design · 10 without references, 10 with generated-art references. Illustrative content only; offers and dates are demo data.</p>${cards}</html>`,
)
console.log(JSON.stringify({ completed: completed.length, total: 20, output }))
assert.equal(completed.length, 20, 'Some samples failed; rerun this script to resume.')
