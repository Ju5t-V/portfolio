import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

export const Y0 = 806
export const K = 0.58
export const PDH = 300
export const SL = 500
export const TP = 1000
export const START = 300
export const DIST = 150
export const ORDER_S = 0.2
export const BRACKET_S = 0.24
export const FLAT_S = 0.95
const STEPS = 100
const MARGIN = 5

export const xOf = (s: number) => +(s * 1000).toFixed(1)
export const yOf = (pts: number) => +(Y0 - pts * K).toFixed(1)

const KEYS: [number, number][] = [
  [0, 0],
  [0.05, -70],
  [0.1, -170],
  [0.15, -60],
  [0.2, 30],
  [0.26, 88],
  [0.3, 70],
  [0.36, 95],
  [0.42, 130],
  [0.47, 100],
  [0.52, 225],
  [0.56, 345],
  [0.6, 440],
  [0.64, 570],
  [0.67, 530],
  [0.69, 640],
  [0.75, 555],
  [0.77, 780],
  [0.81, 690],
  [0.83, 930],
  [0.87, 830],
  [0.89, 1080],
  [0.93, 1000],
  [0.95, 1120],
  [0.97, 1190],
  [1, 1090],
]

function base(s: number) {
  const i = KEYS.findIndex(([k]) => k >= s)
  if (i <= 0) return KEYS[0][1]
  const [a, pa] = KEYS[i - 1]
  const [b, pb] = KEYS[i]
  return pa + ((pb - pa) * (s - a)) / (b - a)
}

export function buildDay() {
  let seed = 11
  const rnd = () =>
    ((seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5) * 2
  const series = Array.from({ length: STEPS + 1 }, (_, i) => {
    if (i === 0 || i === STEPS) return base(i / STEPS)
    return Math.round(base(i / STEPS) + rnd() * 14)
  }).map(Math.round)
  const at = series.findIndex(
    (p, i) => i > 0 && p >= PDH && series[i - 1] < PDH,
  )
  const fillS = +(
    (at - 1 + (PDH - series[at - 1]) / (series[at] - series[at - 1])) /
    STEPS
  ).toFixed(3)
  const rungs: [number, number][] = []
  let stop = PDH - SL
  let trailS: number | null = null
  for (let i = at; i <= FLAT_S * STEPS; i++) {
    if (series[i] - PDH < START) continue
    trailS ??= i / STEPS
    if (series[i] - DIST > stop) {
      stop = series[i] - DIST
      rungs.push([i / STEPS, stop])
    }
  }
  return { series, fillS, trailS: trailS!, rungs }
}

export type Day = ReturnType<typeof buildDay>

export function checkDay({ series, fillS, trailS, rungs }: Day) {
  const need = (ok: boolean, why: string) => {
    if (!ok) throw new Error(`onebar day: ${why}`)
  }
  need(
    series.length === STEPS + 1 && series[0] === 0,
    'the day must start at the open',
  )
  const firstAbove = series.findIndex((p) => p >= PDH)
  need(fillS > ORDER_S, 'the buy stop fills before it is placed')
  need(
    firstAbove / STEPS >= fillS - 1 / STEPS &&
      firstAbove / STEPS <= fillS + 1 / STEPS,
    'the buy stop does not fill where price first reaches it',
  )
  series.forEach((p, i) => {
    if (i / STEPS <= ORDER_S)
      need(p < PDH - 20, 'the buy stop is placed with price at or above it')
    if (i / STEPS < fillS - 1 / STEPS)
      need(p < PDH, `price reaches the order before it fills at ${i}`)
  })
  need(trailS > fillS, 'the trail starts before the fill')
  const trailAt = series.findIndex(
    (p, i) => i / STEPS > fillS && p - PDH >= START,
  )
  need(
    trailS === trailAt / STEPS,
    'the trail does not start when profit reaches its start distance',
  )
  need(
    rungs.length > 5 && rungs[0][0] >= trailS,
    'too few rungs, or a rung before the trail starts',
  )
  rungs.forEach(([s, level], i) => {
    need(
      series[Math.round(s * STEPS)] - DIST === level,
      `rung ${i} is not the price less the trail distance`,
    )
    if (i)
      need(
        level > rungs[i - 1][1] && s > rungs[i - 1][0],
        `the stop moves down or stays at rung ${i}`,
      )
  })
  const stopAt = (i: number) =>
    rungs.findLast(([s]) => s * STEPS <= i)?.[1] ?? PDH - SL
  series.forEach((p, i) => {
    if (i / STEPS < fillS || i / STEPS > FLAT_S) return
    need(p > stopAt(i) + MARGIN, `price touches the stop at ${i}`)
    need(p < PDH + TP - MARGIN, `price touches the target at ${i}`)
  })
  need(
    FLAT_S < 1 && FLAT_S > trailS,
    'the trade must close before the candle does',
  )
}

export const floorPath = ({ fillS, rungs }: Pick<Day, 'fillS' | 'rungs'>) =>
  [
    `M${xOf(fillS)} 1000V${yOf(PDH - SL)}`,
    ...rungs.map(([s, level]) => `H${xOf(s)}V${yOf(level)}`),
    `H${xOf(FLAT_S)}V1000Z`,
  ].join('')

const line = (key: string, y: number, x1: number, x2: number) =>
  `<line class="ob-${key}" data-line="${key}" x1="${x1}" x2="${x2}" y1="${y}" y2="${y}" />`
const point = (key: string, s: number, y: number) =>
  `<path class="ob-point ob-${key}" data-mark="${key}" d="M${xOf(s)} ${y}h.01" />`

export function dayMarkup(day: Day = buildDay()) {
  checkDay(day)
  const { series, fillS, trailS, rungs } = day
  const close = series.at(-1)!
  const wick = (key: string, from: number, to: number) =>
    `<line class="ob-wick" data-wick="${key}" x1="500" x2="500" y1="${yOf(from)}" y2="${yOf(to)}" />`
  const steps = rungs.map(([s, level]) => `${s}:${level}`).join(',')
  const root = `data-y0="${Y0}" data-k="${K}" data-series="${series.join(',')}" data-order="${ORDER_S}" data-fill="${fillS}" data-trail="${trailS}" data-flat="${FLAT_S}" data-rungs="${steps}"`
  const body = [
    `<rect class="ob-body" data-body x="0" width="1000" y="${yOf(close)}" height="${+(Y0 - yOf(close)).toFixed(1)}" />`,
    line('open', Y0, 0, 1000),
    line('pdh', yOf(PDH), 0, 1000),
    line('order', yOf(PDH), xOf(ORDER_S), xOf(fillS)),
    line('tp', yOf(PDH + TP), xOf(BRACKET_S), xOf(FLAT_S)),
    line('sl', yOf(PDH - SL), xOf(BRACKET_S), xOf(fillS)),
    wick('hi', Math.max(...series), close),
    wick('lo', 0, Math.min(...series)),
    `<path class="ob-floor" data-floor d="${floorPath(day)}" />`,
    `<path class="ob-price" data-price d="${series.map((p, i) => `${i ? 'L' : 'M'}${xOf(i / STEPS)} ${yOf(p)}`).join('')}" />`,
    point('fill', fillS, yOf(PDH)),
    point('close', FLAT_S, yOf(series[FLAT_S * STEPS])),
    point('px', 1, yOf(close)),
  ].join('\n')
  return { root, body }
}

export const swap = (html: string, name: string, body: string) => {
  const open = `<!--${name}-->`
  const from = html.indexOf(open)
  const to = html.indexOf(`<!--/${name}-->`)
  if (from < 0 || to < from) throw new Error(`${name} markers missing`)
  return `${html.slice(0, from + open.length)}\n${body}\n${html.slice(to)}`
}

type Point = readonly [number, number]
export const ESCAPE = {
  wall: 470,
  next: 650,
  stop: 760,
  trade: [
    [70, 430],
    [110, 385],
    [150, 455],
    [200, 350],
    [240, 425],
    [300, 520],
    [340, 455],
    [400, 500],
    [440, 440],
    [470, 455],
    [520, 415],
    [560, 440],
    [620, 380],
    [650, 388],
    [700, 340],
    [740, 405],
    [775, 345],
    [820, 480],
    [850, 445],
    [885, 650],
    [905, 760],
  ] as Point[],
}

export function checkEscape({ wall, next, stop, trade }: typeof ESCAPE) {
  const need = (ok: boolean, why: string) => {
    if (!ok) throw new Error(`onebar escape: ${why}`)
  }
  const [startX, entry] = trade[0]
  const [endX, endY] = trade.at(-1)!
  const pts = (y: number) => ((entry - y) * SL) / (stop - entry)
  need(stop > entry, 'the stop is not below the entry')
  need(startX < wall, 'the trade does not open in the first candle')
  need(endX > next, 'the trade does not end in the next candle')
  need(endY === stop, 'the trade does not end on its stop')
  trade.forEach(([x, y], i) => {
    if (i) need(x > trade[i - 1][0], `time runs back at point ${i}`)
    need(pts(y) < TP, `price reaches the target at point ${i}`)
    need(pts(y) < START, `profit starts the trailing stop at point ${i}`)
    if (i < trade.length - 1)
      need(y < stop, `price reaches the stop before the end at point ${i}`)
  })
}

export function escapeMarkup(escape = ESCAPE) {
  checkEscape(escape)
  const { stop, trade } = escape
  return {
    stops: `<path class="tsl" d="M70 ${stop}H440" /><path class="tsl" d="M675 ${stop}H935" />`,
    trade: `<path class="trade" data-trade d="M${trade.map((p) => p.join(' ')).join('L')}" />`,
  }
}

export function withDay(html: string): string {
  const { root, body } = dayMarkup()
  const marked = html.replace(
    /data-y0="[^"]*" data-k="[^"]*" data-series="[^"]*" data-order="[^"]*" data-fill="[^"]*" data-trail="[^"]*" data-flat="[^"]*" data-rungs="[^"]*"/,
    root,
  )
  const { stops, trade } = escapeMarkup()
  return swap(swap(swap(marked, 'day', body), 'stops', stops), 'trade', trade)
}

if (process.argv[1]?.endsWith('onebar-day.ts')) {
  const page = join(process.cwd(), 'prototype/onebar-gold-ea.html')
  writeFileSync(page, withDay(readFileSync(page, 'utf8')))
}
