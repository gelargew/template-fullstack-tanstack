import type { BannerPurpose } from '@/db/schema/studio'
import { BCA_DESIGN_GUIDE } from '@/features/studio/design'
import { purposeDirection } from '@/features/studio/purpose'
import { env } from '@/lib/env.server'

async function checkResponse(response: Response) {
  if (response.ok) return
  if (response.status === 429)
    throw new Error('The image service is busy or its quota is exhausted. Please try again later.')
  if (response.status === 401 || response.status === 403)
    throw new Error(
      'The AI service is not authorized. Ask your administrator to check model access and the API key.',
    )
  throw new Error(
    `The AI service could not complete this request (${response.status}). Please retry.`,
  )
}

export async function generateArtwork(
  brief: string,
  instruction: string,
  references: string[],
  currentArtwork?: string,
  purpose: BannerPurpose = 'brand',
) {
  const headers = {
    Authorization: `Bearer ${env.OPENAI_API_KEY}`,
    'Content-Type': 'application/json',
  }
  const images = [...(currentArtwork ? [currentArtwork] : []), ...references]
  const guide = `${BCA_DESIGN_GUIDE}\nBanner purpose: ${purpose}. ${purposeDirection(purpose)}`
  const task = `Brief: ${brief}\n${instruction ? `Requested change: ${instruction}` : ''}\n${currentArtwork ? 'The first image is the current artwork. Preserve its identity and apply the requested change.' : 'Create a fresh visual direction.'}`
  const planResponse = await fetch('https://api.openai.com/v1/responses', {
    method: 'POST',
    headers,
    signal: AbortSignal.timeout(60_000),
    body: JSON.stringify({
      model: env.OPENAI_TEXT_MODEL,
      instructions: `${guide}\nWrite one concise, concrete image-generation prompt. Return only the prompt, no commentary. Never put banner copy in the artwork.`,
      input: [
        {
          role: 'user',
          content: [
            { type: 'input_text', text: task },
            ...images.map((image_url) => ({ type: 'input_image', image_url, detail: 'auto' })),
          ],
        },
      ],
      max_output_tokens: 2000,
    }),
  })
  await checkResponse(planResponse)
  const plan = (await planResponse.json()) as {
    output?: { content?: { type: string; text?: string }[] }[]
  }
  const direction = plan.output
    ?.flatMap((item) => item.content ?? [])
    .filter((item) => item.type === 'output_text')
    .map((item) => item.text ?? '')
    .join('\n')
  if (!direction) throw new Error('The creative direction could not be prepared. Please retry.')
  const prompt = `${guide}\n${task}\nArt direction: ${direction}`
  let response: Response
  if (images.length) {
    const form = new FormData()
    form.set('model', env.OPENAI_IMAGE_MODEL)
    form.set('prompt', prompt)
    form.set('size', '1536x1024')
    form.set('quality', 'high')
    for (const [index, data] of images.entries()) {
      const bytes = Buffer.from(data.split(',')[1], 'base64')
      form.append('image[]', new Blob([bytes], { type: 'image/png' }), `reference-${index}.png`)
    }
    response = await fetch('https://api.openai.com/v1/images/edits', {
      method: 'POST',
      headers: { Authorization: headers.Authorization },
      body: form,
      signal: AbortSignal.timeout(240_000),
    })
  } else {
    response = await fetch('https://api.openai.com/v1/images/generations', {
      method: 'POST',
      headers,
      signal: AbortSignal.timeout(240_000),
      body: JSON.stringify({
        model: env.OPENAI_IMAGE_MODEL,
        prompt,
        size: '1536x1024',
        quality: 'high',
        n: 1,
      }),
    })
  }
  await checkResponse(response)
  const result = (await response.json()) as { data?: { b64_json?: string }[] }
  const encoded = result.data?.[0]?.b64_json
  if (!encoded) throw new Error('The image service returned no artwork. Please retry.')
  return Buffer.from(encoded, 'base64')
}
