import { describe, expect, it } from 'vitest'
import { isUniqueViolation, likePattern } from './sql'

describe('likePattern', () => {
  it('wraps a plain term', () => {
    expect(likePattern('desk')).toBe('%desk%')
  })

  it('escapes the LIKE wildcards so they match literally', () => {
    // Without this, "100%" matches every row.
    expect(likePattern('100%')).toBe('%100\\%%')
    // ...and "a_b" matches "axb".
    expect(likePattern('a_b')).toBe('%a\\_b%')
  })

  it('escapes the escape character itself', () => {
    expect(likePattern('back\\slash')).toBe('%back\\\\slash%')
  })

  it('leaves other punctuation alone', () => {
    expect(likePattern("o'brien & co")).toBe("%o'brien & co%")
  })
})

describe('isUniqueViolation', () => {
  it('matches the SQLSTATE and constraint name', () => {
    expect(
      isUniqueViolation({ code: '23505', constraint: 'product_sku_unique' }, 'product_sku_unique'),
    ).toBe(true)
  })

  it('rejects a different constraint or a different error', () => {
    expect(
      isUniqueViolation({ code: '23505', constraint: 'user_email_unique' }, 'product_sku_unique'),
    ).toBe(false)
    expect(
      isUniqueViolation({ code: '23503', constraint: 'product_sku_unique' }, 'product_sku_unique'),
    ).toBe(false)
  })

  it('finds the pg error nested in a DrizzleQueryError cause', () => {
    // This is the shape drizzle actually throws.
    const wrapped = Object.assign(new Error('Failed query'), {
      cause: { code: '23505', constraint: 'product_sku_unique' },
    })
    expect(isUniqueViolation(wrapped, 'product_sku_unique')).toBe(true)
  })

  it('is safe on non-errors and cycles', () => {
    expect(isUniqueViolation(null, 'x')).toBe(false)
    expect(isUniqueViolation('boom', 'x')).toBe(false)
    expect(isUniqueViolation(new Error('boom'), 'x')).toBe(false)

    const cyclic: { cause?: unknown } = {}
    cyclic.cause = cyclic
    expect(isUniqueViolation(cyclic, 'x')).toBe(false)
  })
})
