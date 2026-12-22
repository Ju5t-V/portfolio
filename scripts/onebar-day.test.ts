import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  DIST,
  ESCAPE,
  FLAT_S,
  K,
  PDH,
  SL,
  START,
  TP,
  Y0,
  buildDay,
  checkDay,
  checkEscape,
  floorPath,
  withDay,
  xOf,
  yOf,
} from './onebar-day'

const html = readFileSync(
  join(process.cwd(), 'prototype/onebar-gold-ea.html'),
  'utf8',
)
const attr = (name: string) =>
  html.match(new RegExp(`\\s${name}="([^"]+)"`))![1]
const lineY = (key: string) =>
  +html.match(new RegExp(`data-line="${key}"[^>]*y1="([\\d.]+)"`))![1]

describe('the drawn day obeys the EA, in the page as shipped', () => {
  const series = attr('data-series').split(',').map(Number)
  const rungs = attr('data-rungs')
    .split(',')
    .map((r) => r.split(':').map(Number))
    .map(([s, level]) => [s, yOf(level)])
  const floor = html.match(/data-floor d="([^"]+)"/)![1]

  it('keeps the drawing constants of the page and the generator the same', () => {
    expect(+attr('data-y0')).toBe(Y0)
    expect(+attr('data-k')).toBe(K)
  })

  it('places the buy stop on the previous high and the stop and target one stop distance and one target distance from it', () => {
    expect(lineY('pdh')).toBe(yOf(PDH))
    expect(lineY('sl')).toBe(yOf(PDH - SL))
    expect(lineY('tp')).toBe(yOf(PDH + TP))
  })

  it('climbs the stop in rungs, each higher than the last, and ends on the last rung', () => {
    expect(rungs.length).toBeGreaterThan(5)
    rungs.forEach(([s, y], i) => {
      if (i) {
        expect(s).toBeGreaterThan(rungs[i - 1][0])
        expect(y).toBeLessThan(rungs[i - 1][1])
      }
    })
    expect(floor).toBe(floorPath(buildDay()))
    const drawn = [...floor.matchAll(/H([\d.]+)V([\d.]+)/g)].map((m) => [
      +m[1] / 1000,
      +m[2],
    ])
    expect(drawn.slice(0, -1)).toEqual(rungs)
    expect(floor).toMatch(
      new RegExp(`^M${+attr('data-fill') * 1000} 1000V${yOf(PDH - SL)}H`),
    )
  })

  it('climbs in steps a reader can see: at least four of them a twentieth of the drawing high', () => {
    const tall = rungs.filter(
      ([, y], i) => (i ? rungs[i - 1][1] : yOf(PDH - SL)) - y >= 50,
    )
    expect(tall.length).toBeGreaterThanOrEqual(4)
  })

  it('draws the price path from wall to wall, point for point', () => {
    const d = html.match(/data-price d="([^"]+)"/)![1]
    expect(d).toBe(
      series
        .map((p, i) => `${i ? 'L' : 'M'}${xOf(i / 100)} ${yOf(p)}`)
        .join(''),
    )
    expect(d).toMatch(/^M0 .*L1000 [\d.]+$/)
  })

  it('keeps price under the target and above the stop while the trade is open', () => {
    const fill = +attr('data-fill')
    const stopAt = (s: number) =>
      rungs.findLast(([rs]) => rs <= s)?.[1] ?? yOf(PDH - SL)
    series.forEach((pts, i) => {
      const s = i / 100
      if (s < fill || s > FLAT_S) return
      expect(yOf(pts), `price at ${s}`).toBeLessThan(stopAt(s))
      expect(yOf(pts)).toBeGreaterThan(yOf(PDH + TP))
    })
  })

  it('closes the trade before the candle does', () => {
    expect(+attr('data-flat')).toBeLessThan(1)
    expect(+attr('data-fill')).toBeLessThan(+attr('data-trail'))
    expect(+attr('data-trail')).toBeLessThan(+attr('data-flat'))
  })
})

describe('the drawn trade that got out obeys the EA, in the page as shipped', () => {
  const d = html.match(/data-trade d="M([^"]+)"/)![1]
  const drawn = d.split('L').map((p) => p.split(' ').map(Number))
  const stops = [...html.matchAll(/class="tsl" d="M\d+ (\d+)H/g)].map(
    (m) => +m[1],
  )
  const point = (SL_Y: number) => (SL_Y - drawn[0][1]) / SL

  it('draws one stop, below the entry, that never moves because profit never starts the trail', () => {
    expect(stops).toEqual([ESCAPE.stop, ESCAPE.stop])
    const best = drawn[0][1] - Math.min(...drawn.map(([, y]) => y))
    expect(best / point(stops[0])).toBeLessThan(START)
    for (const [, y] of drawn.slice(0, -1)) expect(y).toBeLessThan(stops[0])
    expect(drawn.at(-1)![1]).toBe(stops[0])
  })

  it('opens in the first candle and is stopped in the next', () => {
    expect(drawn[0][0]).toBeLessThan(ESCAPE.wall)
    expect(drawn.at(-1)![0]).toBeGreaterThan(ESCAPE.next)
  })

  it('rejects the first drawing, where profit ran past the trail start and the target', () => {
    const old =
      '70 700L110 655L150 690L200 610L240 640L300 560L340 590L400 490L440 475L470 455L520 415L560 440L620 380L650 388L700 352L740 405L780 335L820 480L850 445L885 650L905 760'
        .split('L')
        .map((p) => p.split(' ').map(Number) as [number, number])
    expect(() => checkEscape({ ...ESCAPE, trade: old })).toThrow(/trail/)
    expect(() => checkEscape(ESCAPE)).not.toThrow()
  })

  it('rejects a stop hit early, a trade that never leaves the day and one that ends off its stop', () => {
    const swap = (i: number, p: [number, number]) =>
      ESCAPE.trade.map((q, k) => (k === i ? p : q))
    expect(() =>
      checkEscape({ ...ESCAPE, trade: swap(5, [300, 770]) }),
    ).toThrow(/before the end/)
    expect(() =>
      checkEscape({
        ...ESCAPE,
        trade: [...ESCAPE.trade.slice(0, 9), [460, 760]],
      }),
    ).toThrow(/next candle/)
    expect(() =>
      checkEscape({ ...ESCAPE, trade: ESCAPE.trade.slice(0, -1) }),
    ).toThrow(/on its stop/)
  })
})

describe('the generator', () => {
  it('checks the same rules itself and rejects broken days', () => {
    const day = buildDay()
    expect(() => checkDay(day)).not.toThrow()
    const rung = day.rungs.length - 2
    const down = day.rungs.map((r, i): [number, number] =>
      i === rung ? [r[0], r[1] - 400] : r,
    )
    expect(() => checkDay({ ...day, rungs: down })).toThrow(/rung/)
    expect(() => checkDay({ ...day, fillS: 0.1 })).toThrow()
    expect(() => checkDay({ ...day, trailS: day.fillS + 0.01 })).toThrow(
      /trail/,
    )
    const hit = day.series.map((p, i) => (i === 80 ? 400 : p))
    expect(() => checkDay({ ...day, series: hit })).toThrow(/stop/)
    const target = day.series.map((p, i) => (i === 90 ? PDH + TP + 20 : p))
    const unclimbed = day.rungs.filter(([s]) => s !== 0.9)
    expect(() =>
      checkDay({ ...day, series: target, rungs: unclimbed }),
    ).toThrow(/target/)
    const early = day.series.map((p, i) => (i === 10 ? PDH + 40 : p))
    expect(() => checkDay({ ...day, series: early })).toThrow()
  })

  it('keeps the whole drawn day on the drawing', () => {
    const { series } = buildDay()
    for (const p of [...series, PDH + TP, PDH - SL]) {
      expect(yOf(p)).toBeGreaterThan(20)
      expect(yOf(p)).toBeLessThan(960)
    }
  })

  it('trails by the trail distance below price', () => {
    const { series, rungs } = buildDay()
    rungs.forEach(([s, level]) =>
      expect(series[Math.round(s * 100)] - DIST).toBe(level),
    )
  })

  it('prints exactly what is in the page', () => {
    expect(withDay(html)).toBe(html)
  })
})
