import { describe, expect, it } from 'vitest'
import { projectSchema, s4LinkSchema, socialLinkSchema } from './schema'
import { projects } from './projects'

const [project] = projects

describe('link URLs are https-only', () => {
  it.each(['javascript:alert(1)', 'http://example.com', 'data:text/html,x'])(
    'rejects %s as a project link',
    (url) => {
      expect(
        projectSchema.safeParse({ ...project, links: { repo: url } }).success,
      ).toBe(false)
    },
  )

  it('rejects a non-https S4 link', () => {
    expect(
      s4LinkSchema.safeParse({
        label: 'x',
        url: 'javascript:alert(1)',
        verified: true,
      }).success,
    ).toBe(false)
  })

  it('rejects a non-https GitHub social', () => {
    expect(
      socialLinkSchema.safeParse({
        id: 'github',
        label: 'GitHub',
        url: 'javascript:alert(1)',
      }).success,
    ).toBe(false)
  })

  it('accepts https links', () => {
    expect(
      socialLinkSchema.safeParse({
        id: 'github',
        label: 'GitHub',
        url: 'https://github.com/Ju5t-V',
      }).success,
    ).toBe(true)
  })
})
