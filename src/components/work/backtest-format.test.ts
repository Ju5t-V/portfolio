import { describe, expect, it } from 'vitest'
import { compact, day, groupDigits, money } from './backtest-format'

describe('backtest formatting', () => {
  it('groups MT5 digits with commas, leaving decimals and times alone', () => {
    expect(groupDigits('147 148.55')).toBe('147,148.55')
    expect(groupDigits('17 625.12 (10.10%)')).toBe('17,625.12 (10.10%)')
    expect(groupDigits('1278')).toBe('1,278')
    expect(groupDigits('-0.1405')).toBe('-0.1405')
    expect(groupDigits('0:13:37')).toBe('0:13:37')
  })

  it('formats money, axis ticks and dates', () => {
    expect(money(157148.55, 'USD')).toBe('USD 157,148.55')
    expect(compact(40000)).toBe('40K')
    expect(compact(0)).toBe('0')
    expect(day('2026-11-20')).toBe('20 Nov 2026')
  })
})
