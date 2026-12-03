import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { gunzipSync } from 'node:zlib'
import { describe, expect, it } from 'vitest'
import { decodeReport, parseNumber, parseReport } from '../../scripts/mt5-report'
import backtest from './xauusd-backtest.json'
import { projects } from './projects'

const mdx = readFileSync(
  join(__dirname, 'work', 'xauusd-breakout-systems.mdx'),
  'utf8',
)
const card = JSON.stringify(
  projects.find((p) => p.slug === 'xauusd-breakout-systems'),
)
const figures: Record<string, string> = backtest.figures
const figure = (key: string) => parseNumber(figures[key])
const words =
  '(?:profit factor|\\bPF\\b|drawdown|win rate|sharpe|profit|returns?|gain)'
const claim = new RegExp(
  `${words}[^.\\n]{0,20}?\\d|\\d[\\d.,]*\\s*%?\\s+(?:\\w+\\s+){0,2}${words}`,
  'i',
)

function typedForms(value: string): string[] {
  return (value.match(/\d[\d ]*(?:\.\d+)?%?/g) ?? [])
    .map((n) => n.trim())
    .filter((n) => n.length >= 4 || n.includes('.'))
    .flatMap((n) => [n, n.replace(/ /g, ','), n.replace(/ /g, '')])
}

describe('xauusd breakout systems content', () => {
  it('the data file is exactly a fresh parse of the committed MT5 report', () => {
    const report = gunzipSync(
      readFileSync(join(__dirname, 'xauusd-backtest-report.htm.gz')),
    )
    expect(parseReport(decodeReport(report))).toEqual(backtest)
  })

  it('flags a typed figure or a claim with a number', () => {
    expect(typedForms('2 627.40 (25.67%)')).toContain('2,627.40')
    expect(typedForms('661 (65.05%)')).toContain('65.05%')
    expect(claim.test('PF 1.7')).toBe(true)
    expect(claim.test('a 26% drawdown')).toBe(true)
    expect(claim.test('Cap the order at 40% free margin')).toBe(false)
    expect(claim.test('drawdown of 26%')).toBe(true)
  })

  it('types no report figure, ranking or numbered claim into prose', () => {
    for (const text of [mdx, card]) {
      expect(text).not.toMatch(/best[- ]performing/i)
      expect(text).not.toMatch(claim)
      for (const value of Object.values(figures)) {
        for (const typed of typedForms(value)) expect(text).not.toContain(typed)
      }
    }
  })

  it('report data adds up to the report totals', () => {
    const net = backtest.years.reduce((sum, y) => sum + y.net, 0)
    const trades = backtest.years.reduce((sum, y) => sum + y.trades, 0)
    expect(net).toBeCloseTo(figure('Total Net Profit'), 2)
    expect(trades).toBe(figure('Total Trades'))
    expect(backtest.curve[0].b).toBe(backtest.deposit)
    expect(backtest.curve.at(-1)?.b).toBeCloseTo(backtest.deposit + net, 2)
  })
})
