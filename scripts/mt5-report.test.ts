import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { decodeReport, parseNumber, parseReport } from './mt5-report'

const fixture = decodeReport(
  readFileSync(join(__dirname, 'fixtures', 'mt5-report.htm')),
)

describe('parseNumber', () => {
  it('reads MT5 numbers with space thousands and a trailing note', () => {
    expect(parseNumber('147 148.55')).toBe(147148.55)
    expect(parseNumber('-212 085.03')).toBe(-212085.03)
    expect(parseNumber('17 625.12 (10.10%)')).toBe(17625.12)
    expect(parseNumber('24.82% (2 513.61)')).toBe(24.82)
  })
})

describe('parseReport', () => {
  const report = parseReport(fixture)

  it('reads the run settings', () => {
    expect(report).toMatchObject({
      server: 'MetaQuotes-Demo (Build 6368)',
      expert: 'GoldBreakoutEA',
      symbol: 'XAUUSD',
      timeframe: 'M1',
      from: '2020-01-01',
      to: '2026-11-20',
      quality: '100% real ticks',
      currency: 'USD',
      deposit: 10000,
      leverage: '1:100',
    })
    expect(report.inputs).toMatchObject({
      InpEntryHour: '6',
      InpRiskPercent: '2.0',
      InpRecoveryMode: 'true',
    })
    expect(Object.keys(report.inputs)).toHaveLength(13)
  })

  it('keeps the result figures exactly as MT5 printed them', () => {
    expect(report.figures['Total Net Profit']).toBe('147 148.55')
    expect(report.figures['Profit Factor']).toBe('1.69')
    expect(report.figures['Equity Drawdown Relative']).toBe('25.67% (2 627.40)')
    expect(report.figures['Total Trades']).toBe('1278')
    expect(report.figures['Long Trades (won %)']).toBe('661 (65.05%)')
  })

  it('turns closing deals into a weekly balance curve that starts at the deposit', () => {
    expect(report.curve).toEqual([
      { t: '2020-01-01', b: 10000 },
      { t: '2020-01-02', b: 9775 },
      { t: '2020-01-09', b: 9816.49 },
      { t: '2021-01-05', b: 8022.26 },
    ])
  })

  it('sums each year from its closing deals', () => {
    expect(report.years).toEqual([
      { year: 2020, trades: 3, net: -183.51, end: 9816.49 },
      { year: 2021, trades: 1, net: -16.16, end: 8022.26 },
    ])
  })
})
