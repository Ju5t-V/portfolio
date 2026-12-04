import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

const mdx = (slug: string) =>
  readFileSync(join(__dirname, 'work', `${slug}.mdx`), 'utf8')
const studies = [
  'onebar-gold-ea',
  'crypto-momentum',
  'qqq-opening-range-breakout',
  'fibonacci-bos-indicator',
]
const privateRepos = ['qqq-opening-range-breakout', 'fibonacci-bos-indicator']

describe.each(studies)('%s page', (slug) => {
  const text = mdx(slug)

  it('ends with the backtest disclaimer', () => {
    expect(text.trimEnd().split('\n').at(-1)).toContain(
      'Backtests are not a promise of future results.',
    )
  })

  it('pins every GitHub link to a full commit sha', () => {
    for (const url of text.match(/https:\/\/github\.com\/[^)\s]+/g) ?? []) {
      expect(url).toMatch(/\/blob\/[0-9a-f]{40}[/]/)
    }
  })

  it.runIf(privateRepos.includes(slug))('links no private repo', () => {
    expect(text).not.toContain('github.com')
  })
})
