import { describe, expect, it } from 'vitest'
import { studyResultsSchema } from './schema'

const valid = {
  label: 'Backtest results',
  run: 'Daily bars, 2020 to 2026, costs charged.',
  tiles: [{ label: 'Trades', value: '12' }],
  tables: [
    {
      caption: 'Results by year',
      columns: ['Year', 'Trades'],
      rows: [['2024', '12']],
    },
  ],
}

describe('study results schema', () => {
  it('accepts tiles and tables', () => {
    expect(studyResultsSchema.safeParse(valid).success).toBe(true)
  })

  it('rejects a row that does not match its columns', () => {
    const bad = {
      ...valid,
      tables: [{ ...valid.tables[0], rows: [['2024', '12', 'extra']] }],
    }
    expect(studyResultsSchema.safeParse(bad).success).toBe(false)
  })

  it('rejects a results block with no tiles', () => {
    expect(studyResultsSchema.safeParse({ ...valid, tiles: [] }).success).toBe(
      false,
    )
  })
})
