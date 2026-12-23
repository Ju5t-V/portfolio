import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { parse } from '../../../scripts/studies/fibonacci-bos-indicator'
import { numberedClaim, studyFigures, typedFigures } from '../figures-guard'
import { projects } from '../projects'
import { studyResultsSchema } from '../schema'
import data from './fibonacci-bos-indicator.json'

const source = (name: string) =>
  readFileSync(join(__dirname, 'fibonacci-bos-indicator-source', name), 'utf8')
const mdx = readFileSync(
  join(__dirname, '..', 'work', 'fibonacci-bos-indicator.mdx'),
  'utf8',
)
const card = JSON.stringify(
  projects.find((p) => p.slug === 'fibonacci-bos-indicator'),
)
const values = studyFigures(data)

describe('fibonacci bos indicator study', () => {
  it('the data file is exactly a fresh parse of the committed sources', () => {
    expect(
      parse({
        timeframes: source('all-timeframes.md'),
        validation: source('validation-report.md'),
        reconciliation: source('v202-reconciliation.json'),
      }),
    ).toEqual(data)
  })

  it('passes the study results schema', () => {
    expect(studyResultsSchema.safeParse(data).success).toBe(true)
  })

  it('types no result figure or numbered claim into prose', () => {
    for (const text of [mdx, card]) {
      expect(typedFigures(text, values)).toEqual([])
      expect(text).not.toMatch(numberedClaim)
    }
  })

  it('shows the losses on M30 and H1 without the 21:55 close', () => {
    const table = data.tables.find((t) => /without the 21:55/.test(t.caption))!
    for (const tf of ['M30', 'H1']) {
      const mean = table.rows.find((r) => r[0] === tf)![2]
      expect(mean).toMatch(/^-.*\[-[\d.]+, -[\d.]+\]$/)
    }
    expect(mdx).toContain('also lost on M30 and H1')
  })

  it('credits the original indicator', () => {
    expect(mdx).toContain('523 - MDC')
  })
})
