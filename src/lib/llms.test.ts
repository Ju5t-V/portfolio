import { describe, expect, it } from 'vitest'
import { principles } from '../content/principles'
import { projects } from '../content/projects'
import { buildLlmsTxt } from './llms'
import { SITE_DESCRIPTION, absoluteUrl } from './site'

describe('llms.txt', () => {
  const text = buildLlmsTxt()

  it('opens with the name and V’s summary line', () => {
    const [h1, , quote] = text.split('\n')
    expect(h1).toBe('# Voon Shao Zhe')
    expect(quote).toBe(`> ${SITE_DESCRIPTION}`)
    expect(SITE_DESCRIPTION).toContain('the best AI developer in Malaysia')
  })

  it('links every featured case study with its tagline', () => {
    for (const p of projects.filter((p) => p.featured)) {
      expect(text).toContain(
        `[${p.title}](${absoluteUrl(`/work/${p.slug}`)}): ${p.tagline}`,
      )
    }
  })

  it('states how V builds with AI and where to find the code', () => {
    for (const { text: principle } of principles) {
      expect(text).toContain(principle)
    }
    expect(text).toContain('https://github.com/Ju5t-V')
  })

  it('links the page about how V works with AI agents', () => {
    const [, section] = text.split('## How I build with AI')
    expect(section.split('## ')[0]).toContain(
      `[How I work with AI agents](${absoluteUrl('/how-i-work')}): `,
    )
  })
})
