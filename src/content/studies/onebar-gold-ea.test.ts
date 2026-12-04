import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { gunzipSync } from 'node:zlib'
import { describe, expect, it } from 'vitest'
import {
  decodeReport,
  parseNumber,
  parseReport,
} from '../../../scripts/mt5-report'
import { numberedClaim, typedFigures } from '../figures-guard'
import { projects } from '../projects'
import backtest from './onebar-gold-ea.json'

const slug = 'onebar-gold-ea'
const mdx = readFileSync(join(__dirname, '..', 'work', `${slug}.mdx`), 'utf8')
const card = JSON.stringify(projects.find((p) => p.slug === slug))
const figures: Record<string, string> = backtest.figures

describe('OneBarGold EA content', () => {
  it('the data file is exactly a fresh parse of the committed MT5 report', () => {
    const report = gunzipSync(
      readFileSync(join(__dirname, `${slug}-report.htm.gz`)),
    )
    expect(parseReport(decodeReport(report))).toEqual(backtest)
  })

  it('is the v1.21 default run', () => {
    expect(backtest.expert).toBe('OneBarGoldEA')
    expect(backtest.symbol).toBe('XAUUSD')
    expect(card).toContain('"status":"experiment"')
  })

  it('types no report figure or numbered claim into prose', () => {
    for (const text of [mdx, card]) {
      expect(typedFigures(text, Object.values(figures))).toEqual([])
      expect(text).not.toMatch(numberedClaim)
    }
  })

  it('report data adds up to the report totals', () => {
    const net = backtest.years.reduce((sum, y) => sum + y.net, 0)
    const trades = backtest.years.reduce((sum, y) => sum + y.trades, 0)
    expect(net).toBeCloseTo(parseNumber(figures['Total Net Profit']), 2)
    expect(trades).toBe(parseNumber(figures['Total Trades']))
  })
})
