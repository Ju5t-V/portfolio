import { describe, expect, it } from 'vitest'
import { projects } from '../../content/projects'
import { splitResultMetrics } from './CountUpResult'

describe('splitResultMetrics', () => {
  it('selects measured results while preserving the original copy', () => {
    const expected: Record<string, string[]> = {
      'coding-survival': ['77.67', '30'],
      'csv-import-engine': ['100', '97', '6.6', '38'],
      'xauusd-breakout-systems': ['10'],
    }

    for (const { slug, results, featured } of projects) {
      if (!featured || !results[0]) continue

      const [result] = results
      const parts = splitResultMetrics(slug, result)
      expect(parts.map(({ text }) => text).join('')).toBe(result)
      expect(
        parts.filter(({ metric }) => metric).map(({ text }) => text),
      ).toEqual(expected[slug] ?? [])
    }
  })
})
