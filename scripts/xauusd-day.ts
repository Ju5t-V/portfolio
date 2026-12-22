import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

export const HI = 150
export const LO = 300
export const X0 = 20
export const X1 = 580
export const ORDER_AT = 6
const REACH = 45
const START = 45
const DIST = 30
const GAP = 4

type Pt = [number, number]
export const x = (t: number) => +(X0 + (t * (X1 - X0)) / 24).toFixed(1)

const KEYS: Pt[] = [
  [0, 235], [1.5, 248], [3, 226], [4.5, 244], [6, 232], [7.3, 228],
  [8, 205], [9, 168], [9.6, 143], [10.5, 120], [11.5, 104], [12.5, 92],
  [13.2, 100], [14.5, 74], [15.4, 84], [16.6, 58], [17.6, 66], [19, 46],
  [20, 56], [21.4, 40], [22.6, 46], [24, 34],
]

function line(t: number) {
  const i = KEYS.findIndex(([k]) => k >= t)
  if (i <= 0) return KEYS[0][1]
  const [a, ya] = KEYS[i - 1]
  const [b, yb] = KEYS[i]
  return ya + ((yb - ya) * (t - a)) / (b - a)
}

export function buildDay() {
  let seed = 7
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5) * 2
  const price: Pt[] = []
  for (let t = 0; t <= 24.001; t += 0.2) {
    const wobble = rnd() * (t < 9 ? 6 : 7)
    let y = line(t) + wobble
    if (t < 7.4) y = Math.min(Math.max(y, t < ORDER_AT ? 190 : 212), t < ORDER_AT ? 270 : 246)
    price.push([+t.toFixed(1), +y.toFixed(1)])
  }
  const at = price.findIndex(([, y], i) => i > 0 && y <= HI && price[i - 1][1] > HI)
  const [t0, y0] = price[at - 1]
  const [t1, y1] = price[at]
  const fillT = +(t0 + ((y0 - HI) / (y0 - y1)) * (t1 - t0)).toFixed(2)
  const stop: Pt[] = [[x(fillT), HI + REACH]]
  let level = HI + REACH
  let trailT: number | null = null
  for (let i = at; i < price.length; i++) {
    const [t] = price[i]
    if (i > at) price[i][1] = +Math.min(price[i][1], HI - 8, level - GAP).toFixed(1)
    const y = price[i][1]
    const next = +(y + DIST).toFixed(1)
    if (trailT === null ? y <= HI - START : next < level) {
      trailT ??= t
      level = Math.min(level, next)
      stop.push([x(t), stop.at(-1)![1]], [x(t), level])
    }
  }
  stop.push([x(24), level])
  return { price, fillT, trailT: trailT!, stop }
}

export type Day = ReturnType<typeof buildDay>

export function checkDay({ price, fillT, trailT, stop }: Day) {
  const need = (ok: boolean, why: string) => {
    if (!ok) throw new Error(`xauusd day: ${why}`)
  }
  need(trailT > fillT, 'the trail starts before the fill')
  need(stop[0][0] === x(fillT), 'the stop does not start at the fill')
  stop.forEach(([, y], i) => i && need(y <= stop[i - 1][1], `the stop moves down at step ${i}`))
  const stopAt = (px: number) => stop.findLast(([sx]) => sx <= px)![1]
  for (const [t, y] of price) {
    if (t < fillT - 0.3) need(y > HI && y < LO, `price leaves the lines before the fill at ${t}`)
    if (x(t) >= x(fillT)) need(y < stopAt(x(t)), `price crosses the stop at ${t}`)
  }
}

const d = (pts: Pt[]) => pts.map(([px, y], i) => `${i ? 'L' : 'M'}${x(px)} ${y}`).join('')
const stepPath = (stop: Pt[]) =>
  stop.map(([px, y], i) => (i === 0 ? `M${px} ${y}` : px === stop[i - 1][0] ? `V${y}` : `H${px}`)).join('')

export function dayMarkup(day: Day = buildDay()) {
  checkDay(day)
  const fx = x(day.fillT)
  const sx = x(ORDER_AT)
  const svg = [
    `<line class="hl hl--hi" x1="${X0}" x2="${X1}" y1="${HI}" y2="${HI}" />`,
    `<line class="hl hl--lo" x1="${X0}" x2="${X1}" y1="${LO}" y2="${LO}" />`,
    `<line class="ord ord--buy" data-ord="buy" x1="${sx}" x2="${sx + 40}" y1="${HI}" y2="${HI}" />`,
    `<line class="ord ord--sell" data-ord="sell" x1="${sx}" x2="${sx + 40}" y1="${LO}" y2="${LO}" />`,
    `<path class="sl" data-sl="buy" d="M${sx} ${HI}V${HI + REACH}H${sx + 30}" />`,
    `<path class="sl" data-sl="sell" d="M${sx} ${LO}V${LO - REACH}H${sx + 30}" />`,
    '<g clip-path="url(#xa-clip)">',
    `<path class="px" data-price d="${d(day.price)}" />`,
    `<path class="trail" data-trail data-t="${day.trailT}" d="${stepPath(day.stop)}" />`,
    '</g>',
  ].join('\n')
  const mark = `<span class="mark" data-fill data-t="${day.fillT}" data-x="${fx}" data-y="${HI}" style="left:${+((fx / 600) * 100).toFixed(2)}%;top:${+((HI / 400) * 100).toFixed(2)}%" aria-hidden="true"><svg viewBox="-9 -9 18 18" focusable="false"><circle r="8" /><path d="M-4 3 0 -4 4 3" /></svg></span>`
  return { svg, mark }
}

const swap = (html: string, name: string, body: string) => {
  const open = `<!--${name}-->`
  const close = `<!--/${name}-->`
  const from = html.indexOf(open)
  const to = html.indexOf(close)
  if (from < 0 || to < from) throw new Error(`${name} markers missing`)
  return `${html.slice(0, from + open.length)}\n${body}\n${html.slice(to)}`
}

export function withDay(html: string): string {
  const { svg, mark } = dayMarkup()
  return swap(swap(html, 'day', svg), 'mark', mark)
}

if (process.argv[1]?.endsWith('xauusd-day.ts')) {
  const page = join(process.cwd(), 'prototype/xauusd-breakout-systems.html')
  writeFileSync(page, withDay(readFileSync(page, 'utf8')))
}
