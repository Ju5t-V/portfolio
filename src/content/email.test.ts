import { describe, expect, it } from 'vitest'
import { emailAddress } from './email'

describe('emailAddress', () => {
  it('extracts the address from a mailto url', () => {
    expect(emailAddress('mailto:a@b.co')).toBe('a@b.co')
  })

  it('returns undefined for the placeholder or empty input', () => {
    expect(emailAddress('#')).toBeUndefined()
    expect(emailAddress('')).toBeUndefined()
    expect(emailAddress(undefined)).toBeUndefined()
  })

  it('rejects non-mailto schemes', () => {
    expect(emailAddress('javascript:alert(1)')).toBeUndefined()
    expect(emailAddress('https://a@b.co')).toBeUndefined()
  })

  it('rejects a mailto url with a query', () => {
    expect(emailAddress('mailto:a@b.co?subject=hi')).toBeUndefined()
  })
})
