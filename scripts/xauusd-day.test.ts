import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { buildDay, checkDay, withDay } from './xauusd-day'

const html = readFileSync(
  join(process.cwd(), 'prototype/xauusd-breakout-systems.html'),
  'utf8',
)
const attr = (tag: string, name: string) =>
  html.match(new RegExp(`<[^>]*${tag}[^>]*\\s${name}="([^"]+)"`))![1]

type Pt = [number, number]
const polyline = (d: string): Pt[] =>
  [...d.matchAll(/[ML]([\d.]+) ([\d.]+)/g)].map((m) => [+m[1], +m[2]])

function stepLine(d: string): Pt[] {
  const out: Pt[] = []
  let x = 0
  let y = 0
  for (const [, c, a, b] of d.matchAll(/([MHV])([\d.]+)(?: ([\d.]+))?/g)) {
    if (c === 'M') [x, y] = [+a, +b]
    if (c === 'H') x = +a
    if (c === 'V') y = +a
    out.push([x, y])
  }
  return out
}

const price = polyline(attr('data-price', 'd'))
const stop = stepLine(attr('data-trail', 'd'))
const stopAt = (x: number) => stop.findLast(([sx]) => sx <= x + 1e-9)![1]
const HI = +attr('hl--hi', 'y1')
const LO = +attr('hl--lo', 'y1')
const mark = html.match(/data-fill[^>]*data-x="([\d.]+)" data-y="([\d.]+)"/)!
const fillX = +mark[1]

describe('the drawn day obeys the EA, in the page as shipped', () => {
  it('starts the stop at the fill and only ever moves it up', () => {
    expect(stop[0][0]).toBeCloseTo(fillX, 1)
    for (let i = 1; i < stop.length; i++)
      expect(stop[i][1], `step ${i}`).toBeLessThanOrEqual(stop[i - 1][1])
    expect(stop.some(([, y], i) => i && y < stop[i - 1][1])).toBe(true)
  })

  it('never lets the price cross the stop while the trade is open', () => {
    for (const [x, y] of price.filter(([x]) => x >= fillX))
      expect(y, `price at x=${x}`).toBeLessThan(stopAt(x))
  })

  it('starts trailing only after the fill', () => {
    const first = stop.findIndex(([, y], i) => i && y < stop[0][1])
    expect(stop[first][0]).toBeGreaterThan(fillX)
  })

  it('puts the fill on the high line and keeps the price between the lines until then', () => {
    expect(+mark[2]).toBe(HI)
    for (const [x, y] of price.filter(([x]) => x < fillX - 3)) {
      expect(y, `before the fill at x=${x}`).toBeGreaterThan(HI)
      expect(y).toBeLessThan(LO)
    }
  })

  it('has both orders on the two lines', () => {
    expect(+attr('ord--buy', 'y1')).toBe(HI)
    expect(+attr('ord--sell', 'y1')).toBe(LO)
  })
})

describe('the generator', () => {
  it('checks the same rules itself', () => {
    const day = buildDay()
    expect(() => checkDay(day)).not.toThrow()
    expect(() =>
      checkDay({ ...day, stop: [...day.stop, [day.stop.at(-1)![0], 999]] }),
    ).toThrow()
  })

  it('prints exactly what is in the page', () => {
    expect(withDay(html)).toBe(html)
  })
})
