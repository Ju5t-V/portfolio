import { describe, expect, it } from 'vitest'
import { isPublicBuild, resolveSiteUrl } from './site'

describe('resolveSiteUrl', () => {
  it('falls back to localhost for local builds', () => {
    expect(resolveSiteUrl({})).toBe('http://localhost:3000')
    expect(resolveSiteUrl({ NEXT_PUBLIC_SITE_URL: 'nope' })).toBe(
      'http://localhost:3000',
    )
    expect(resolveSiteUrl({ NODE_ENV: 'production' })).toBe(
      'http://localhost:3000',
    )
  })

  it('normalises a valid origin', () => {
    expect(
      resolveSiteUrl({ NEXT_PUBLIC_SITE_URL: ' https://a.example/path?x=1 ' }),
    ).toBe('https://a.example')
  })

  it('throws on public builds without a valid origin', () => {
    const prod = { VERCEL_ENV: 'production' }
    const ci = { NODE_ENV: 'production', CI: 'true' }
    for (const env of [prod, ci]) {
      expect(isPublicBuild(env)).toBe(true)
      expect(() => resolveSiteUrl(env)).toThrow(/NEXT_PUBLIC_SITE_URL/)
      expect(() =>
        resolveSiteUrl({ ...env, NEXT_PUBLIC_SITE_URL: 'ftp://a.example' }),
      ).toThrow()
      expect(() =>
        resolveSiteUrl({ ...env, NEXT_PUBLIC_SITE_URL: 'not a url' }),
      ).toThrow()
      expect(
        resolveSiteUrl({ ...env, NEXT_PUBLIC_SITE_URL: 'https://a.example' }),
      ).toBe('https://a.example')
    }
  })
})
