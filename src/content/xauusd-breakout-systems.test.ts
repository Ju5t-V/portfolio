import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { projects } from './projects'

const banned =
  /profit factor|\bPF\b|drawdown|best[- ]performing|win rate|\breturns?\b|sharpe|\bP&L\b/i

describe('xauusd breakout systems content', () => {
  it('flags a performance figure', () => {
    expect(banned.test('PF 1.01, 46% drawdown')).toBe(true)
  })

  it('shows no performance figures', () => {
    const mdx = readFileSync(
      join(__dirname, 'work', 'xauusd-breakout-systems.mdx'),
      'utf8',
    )
    const card = JSON.stringify(
      projects.find((p) => p.slug === 'xauusd-breakout-systems'),
    )
    expect(mdx).not.toMatch(banned)
    expect(card).not.toMatch(banned)
  })
})
