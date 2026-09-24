import { describe, expect, it } from 'vitest'
import { parseGcsCredentials } from './credentials'

const user = {
  type: 'authorized_user',
  client_id: 'id',
  client_secret: 'secret',
  refresh_token: 'refresh',
}
describe('explicit GCS credentials', () => {
  it('uses ADC when no explicit credentials are configured', () =>
    expect(parseGcsCredentials()).toBeUndefined())
  it('supports equivalent JSON and base64 user credentials', () => {
    const json = JSON.stringify(user)
    expect(parseGcsCredentials(json)).toEqual(user)
    expect(parseGcsCredentials(undefined, Buffer.from(json).toString('base64'))).toEqual(user)
  })
  it('preserves service-account PEM newlines', () => {
    const service = {
      type: 'service_account',
      project_id: 'test',
      client_email: 'app@test.iam.gserviceaccount.com',
      private_key: '-----BEGIN PRIVATE KEY-----\nexample\n-----END PRIVATE KEY-----\n',
    }
    expect(parseGcsCredentials(JSON.stringify(service))).toEqual(service)
  })
  it('rejects conflicting formats', () =>
    expect(() => parseGcsCredentials('{}', 'e30=')).toThrow('Set only one'))
  it('rejects malformed and unsupported input without exposing values', () => {
    for (const json of [
      'private-secret',
      JSON.stringify({ type: 'external_account', refresh_token: 'private-secret' }),
      '{}',
    ]) {
      try {
        parseGcsCredentials(json)
        expect.fail('Should reject')
      } catch (error) {
        expect(String(error)).toContain('Invalid GCS credentials')
        expect(String(error)).not.toContain('private-secret')
      }
    }
    expect(() => parseGcsCredentials(undefined, 'bad!')).toThrow('Invalid GCS credentials')
  })
})
