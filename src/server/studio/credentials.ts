import { z } from 'zod'

const credentialsSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('service_account'),
    project_id: z.string().min(1),
    client_email: z.email(),
    private_key: z.string().min(1),
    private_key_id: z.string().optional(),
  }),
  z.object({
    type: z.literal('authorized_user'),
    client_id: z.string().min(1),
    client_secret: z.string().min(1),
    refresh_token: z.string().min(1),
  }),
])

export function parseGcsCredentials(json?: string, base64?: string) {
  if (!json && !base64) return undefined
  if (json && base64)
    throw new Error('Set only one of GCS_CREDENTIALS_JSON or GCS_CREDENTIALS_BASE64.')
  try {
    if (base64 && (!/^[A-Za-z0-9+/]+={0,2}$/.test(base64) || base64.length % 4 !== 0))
      throw new Error('Invalid encoding')
    return credentialsSchema.parse(
      JSON.parse(json ?? Buffer.from(base64!, 'base64').toString('utf8')),
    )
  } catch {
    // Never attach the parser error: it may contain credential values.
    throw new Error(
      'Invalid GCS credentials. Provide service-account or authorized-user JSON, directly or base64-encoded.',
    )
  }
}
