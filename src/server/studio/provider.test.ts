import { afterEach, describe, expect, it, vi } from 'vitest'

vi.mock('@/lib/env.server', () => ({
  env: {
    OPENAI_API_KEY: 'test-key',
    OPENAI_TEXT_MODEL: 'gpt-6-luna',
    OPENAI_IMAGE_MODEL: 'gpt-image-2.5-sunburst',
  },
}))

import { generateArtwork } from './provider'

afterEach(() => vi.unstubAllGlobals())
describe('OpenAI artwork provider', () => {
  it('applies the base BCA guide without references and separates copy from artwork', async () => {
    const fetcher = vi
      .fn()
      .mockResolvedValueOnce(
        Response.json({
          output: [
            { content: [{ type: 'output_text', text: 'Blue optimistic cityscape, no text.' }] },
          ],
        }),
      )
      .mockResolvedValueOnce(Response.json({ data: [{ b64_json: 'aW1hZ2U=' }] }))
    vi.stubGlobal('fetch', fetcher)
    expect(
      (await generateArtwork('Everyday possibilities', '', [], undefined, 'product')).toString(),
    ).toBe('image')
    const plan = JSON.parse(fetcher.mock.calls[0][1].body)
    expect(plan.model).toBe('gpt-6-luna')
    expect(plan.instructions).toContain('#005CAA')
    expect(plan.instructions).toContain('Banner purpose: product')
    expect(plan.instructions).toContain('never invent app interfaces')
    expect(plan.instructions).toContain('NO letters')
    const request = JSON.parse(fetcher.mock.calls[1][1].body)
    expect(request.prompt).toContain('Blue optimistic cityscape')
    expect(request.prompt).toContain('Brand rules take precedence')
    expect(fetcher.mock.calls[1][0]).toContain('/images/generations')
  })
  it('passes unified references and current artwork to the editing API', async () => {
    const fetcher = vi
      .fn()
      .mockResolvedValueOnce(
        Response.json({
          output: [{ content: [{ type: 'output_text', text: 'A lighter blue scene' }] }],
        }),
      )
      .mockResolvedValueOnce(Response.json({ data: [{ b64_json: 'aW1hZ2U=' }] }))
    vi.stubGlobal('fetch', fetcher)
    await generateArtwork(
      'A scene',
      'Make it lighter',
      ['data:image/png;base64,YQ=='],
      'data:image/png;base64,Yg==',
    )
    expect(fetcher.mock.calls[1][0]).toContain('/images/edits')
    const form = fetcher.mock.calls[1][1].body as FormData
    expect(form.getAll('image[]')).toHaveLength(2)
    expect(form.get('prompt')).toContain('first image is the current artwork')
    expect(form.get('prompt')).toContain('Make it lighter')
  })
  it('returns actionable quota errors without leaking credentials', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('{}', { status: 429 })))
    await expect(generateArtwork('Brief', '', [])).rejects.toThrow('quota')
  })
  it('rejects an empty model response', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json({ output: [] })))
    await expect(generateArtwork('Brief', '', [])).rejects.toThrow('could not be prepared')
  })
})
