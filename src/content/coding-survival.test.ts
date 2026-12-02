import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { projects } from './projects'

const mdxPath = join(__dirname, 'work', 'coding-survival.mdx')
const projectsPath = join(__dirname, 'projects.ts')
const mediaDir = join(
  __dirname,
  '..',
  '..',
  'public',
  'work',
  'coding-survival',
)

describe('coding survival content', () => {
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

  it('never says zombie', () => {
    for (const path of [projectsPath, mdxPath]) {
      expect(readFileSync(path, 'utf8')).not.toMatch(/zombie/i)
    }
  })

  it('leads with the question terminal still', () => {
    const project = projects.find((p) => p.slug === 'coding-survival')
    const first = project?.media[0]
    expect(first).toMatchObject({
      type: 'image',
      src: '/work/coding-survival/question-terminal.webp',
    })
    expect(first?.alt.trim()).not.toBe('')
  })

  it('keeps every media file at or under 3 MB', () => {
    for (const name of readdirSync(mediaDir)) {
      expect(statSync(join(mediaDir, name)).size).toBeLessThanOrEqual(
        3 * 1024 * 1024,
      )
    }
  })
})
