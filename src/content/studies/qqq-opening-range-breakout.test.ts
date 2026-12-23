import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  parse,
  parseCsv,
  byYear,
} from '../../../scripts/studies/qqq-opening-range-breakout'
import { studyResultsSchema } from '../schema'
import { numberedClaim, studyFigures, typedFigures } from '../figures-guard'
import { projects } from '../projects'
import results from './qqq-opening-range-breakout.json'

const source = (name: string) =>
  readFileSync(
    join(__dirname, 'qqq-opening-range-breakout-source', name),
    'utf8',
  )
const files = {
  sweep: source('sweep.csv'),
  trades: source('trades.csv'),
  config: source('config.yaml'),
  benchmark: source('benchmark.csv'),
}
const mdx = readFileSync(
  join(__dirname, '..', 'work', 'qqq-opening-range-breakout.mdx'),
  'utf8',
)
const card = JSON.stringify(
  projects.find((p) => p.slug === 'qqq-opening-range-breakout'),
)
const values = studyFigures(results)

describe('qqq opening range breakout study', () => {
  it('the data file is exactly a fresh parse of the committed sources', () => {
    expect(parse(files)).toEqual(results)
  })

  it('passes the study results schema', () => {
    expect(studyResultsSchema.safeParse(results).success).toBe(true)
  })

  it('types no result figure or numbered claim into prose', () => {
    for (const text of [mdx, card]) {
      expect(typedFigures(text, values)).toEqual([])
      expect(text).not.toMatch(numberedClaim)
    }
  })

  it('shows the return of simply holding QQQ beside its own', () => {
    const table = results.tables.find((t) => /holding QQQ/.test(t.caption))!
    expect(table.rows.map((r) => r[1])).toEqual([
      'This strategy',
      'Holding QQQ',
      'This strategy',
      'Holding QQQ',
    ])
    expect(mdx).toContain('holding QQQ made more')
  })

  it('by-year rows add up to the trade file', () => {
    const rows = parseCsv(files.trades)
    const years = byYear(rows)
    expect(years.reduce((n, y) => n + y.trades, 0)).toBe(rows.length)
    const r = rows.reduce((n, t) => n + Number(t.r_multiple), 0)
    expect(years.reduce((n, y) => n + y.r, 0)).toBeCloseTo(r, 6)
  })
})
