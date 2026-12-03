import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { projects } from './projects'

const mdxPath = join(__dirname, 'work', 'csv-import-engine.mdx')
const mediaDir = join(
  __dirname,
  '..',
  '..',
  'public',
  'work',
  'csv-import-engine',
)

describe('csv import engine content', () => {
  it('has 600 to 900 words of prose', () => {
    const prose = readFileSync(mdxPath, 'utf8')
      .split('\n')
      .filter((line) => !/^\s*(import|export)\s/.test(line))
      .join('\n')
      .replace(/<[^>]*>/g, ' ')
    const words = prose.split(/\s+/).filter(Boolean).length
    expect(words).toBeGreaterThanOrEqual(600)
    expect(words).toBeLessThanOrEqual(900)
  })

  it('leads with the import results still', () => {
    const project = projects.find((p) => p.slug === 'csv-import-engine')
    const first = project?.media[0]
    expect(first).toMatchObject({
      type: 'image',
      src: '/work/csv-import-engine/import-results.webp',
    })
    expect(first?.alt.trim()).not.toBe('')
  })

  it('keeps every image at or under 300 KB', () => {
    for (const name of readdirSync(mediaDir)) {
      expect(statSync(join(mediaDir, name)).size).toBeLessThanOrEqual(
        300 * 1024,
      )
    }
  })
})
