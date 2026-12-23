import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { swap } from './onebar-day'

export const HIGH = 390
export const LOW = 610
export const RANGE_X = 240
export const OUT_X = 950
export const STEP = 5
export const BARS = 30

export type Pt = [number, number]
export type Day = {
  name: string
  end: string
  label: string
  path: Pt[]
  side: 'buy' | 'short' | null
  fill: number | null
  exit: number | null
}
type Table = { caption: string; columns: string[]; rows: string[][] }
export type Study = { run: string; tables: Table[] }

const OPENING: Pt[] = [
  [0, 505],
  [20, 470],
  [40, 520],
  [60, 545],
  [80, 500],
  [100, 430],
  [120, 455],
  [140, 560],
  [165, LOW],
  [185, 555],
  [215, HIGH],
  [240, 440],
]
const REST: Record<'up' | 'down' | 'none', Pt[]> = {
  up: [
    [275, 520],
    [300, 440],
    [330, HIGH],
    [380, 345],
    [420, 405],
    [470, 350],
    [540, 320],
    [600, 250],
    [650, 285],
    [720, 205],
    [770, 225],
    [850, 130],
    [890, 160],
    [OUT_X, 95],
  ],
  down: [
    [290, 500],
    [320, 570],
    [350, 520],
    [400, LOW],
    [450, 680],
    [500, 640],
    [560, 735],
    [610, 705],
    [660, 780],
    [700, 650],
    [735, 560],
    [765, 600],
    [815, HIGH],
    [860, 330],
    [900, 365],
    [OUT_X, 320],
  ],
  none: [
    [290, 530],
    [340, 585],
    [400, 500],
    [450, 425],
    [510, 470],
    [560, 415],
    [630, 520],
    [690, 575],
    [750, 515],
    [800, 540],
    [870, 455],
    [OUT_X, 490],
  ],
}

const wobble = (i: number) => {
  const h = Math.sin(i * 12.9898) * 43758.5453
  return (h - Math.floor(h) - 0.5) * 34
}

const clamp = (v: number, lo: number, hi: number) =>
  Math.min(hi, Math.max(lo, v))

function walk(marks: Pt[], limits: (x: number) => Pt): Pt[] {
  const out: Pt[] = []
  for (let x = 0; x <= OUT_X; x += STEP) {
    const mark = marks.find(([mx]) => mx === x)
    if (mark) {
      out.push(mark)
      continue
    }
    const b = marks.findIndex(([mx]) => mx > x)
    const [[ax, ay], [bx, by]] = [marks[b - 1], marks[b]]
    const y = ay + ((by - ay) * (x - ax)) / (bx - ax) + wobble(x / STEP)
    const [lo, hi] = limits(x)
    out.push([x, +clamp(y, lo, hi).toFixed(1)])
  }
  return out
}

const inside: Pt = [HIGH + 6, LOW - 6]

export function buildDays(): Record<'up' | 'down' | 'none', Day> {
  const before = (x: number, fill: number, after: Pt): Pt =>
    x < fill ? inside : after
  return {
    up: {
      name: 'Break up',
      end: 'Bought above the range, out at 15:55 ET',
      label:
        'Illustration of a break up. Price leaves the range at the top: buy. The stop is at the range low and is not reached. Out at 15:55 ET.',
      path: walk([...OPENING, ...REST.up], (x) =>
        before(x, 330, [40, LOW - 20]),
      ),
      side: 'buy',
      fill: 330,
      exit: OUT_X,
    },
    down: {
      name: 'Break down',
      end: 'Shorted below the range, stopped at the other side',
      label:
        'Illustration of a break down. Price leaves the range at the bottom: short. Then it turns, crosses the whole range and hits the stop at the range high.',
      path: walk([...OPENING, ...REST.down], (x) =>
        before(x, 400, x < 815 ? [HIGH + 6, 800] : [40, HIGH - 6]),
      ),
      side: 'short',
      fill: 400,
      exit: 815,
    },
    none: {
      name: 'No break',
      end: 'Price never left the range: no trade',
      label:
        'Illustration of a day with no break. Price stays inside the range until 15:55 ET, so there is no trade.',
      path: walk([...OPENING, ...REST.none], () => inside),
      side: null,
      fill: null,
      exit: null,
    },
  }
}

export function checkDay({ name, path, side, fill, exit }: Day) {
  const fail = (why: string): never => {
    throw new Error(`${name}: ${why}`)
  }
  const ys = (from: number, to: number) =>
    path.filter(([x]) => x >= from && x <= to).map(([, y]) => y)
  const open = ys(0, RANGE_X)
  if (Math.min(...open) !== HIGH || Math.max(...open) !== LOW)
    fail('the first 30 minutes do not make the range')
  const waiting = ys(RANGE_X + 1, (fill ?? OUT_X + STEP) - 1)
  if (waiting.some((y) => y <= HIGH || y >= LOW))
    fail('price leaves the range without a trade')
  if (!side) return
  if (fill === null || exit === null) return fail('a trade has no fill or exit')
  const [entry, stop] = side === 'buy' ? [HIGH, LOW] : [LOW, HIGH]
  const at = (x: number) => path.find(([px]) => px === x)?.[1]
  if (at(fill) !== entry) fail('the fill is not at the edge of the range')
  const reached = (y: number) => (side === 'buy' ? y >= stop : y <= stop)
  if (ys(fill, exit - 1).some(reached)) fail('the trade survives its stop')
  if (exit !== OUT_X && at(exit) !== stop)
    fail('the trade ends away from its stop and before 15:55')
}

const d = (path: Pt[]) => `M${path.map((p) => p.join(' ')).join('L')}`

function dayMarkup(key: string, day: Day): string {
  checkDay(day)
  const { side, fill, exit, path } = day
  const last = path[path.length - 1]
  const traded = side !== null && fill !== null && exit !== null
  const top = side === 'buy' ? 0 : HIGH
  const height = side === 'buy' ? LOW : 1000 - HIGH
  const entry = side === 'buy' ? HIGH : LOW
  const exitY = path.find(([x]) => x === exit)?.[1]
  return [
    `<figure class="day" data-day="${key}"${traded ? ` data-side="${side}" data-fill="${fill}" data-exit="${exit}"` : ''}>`,
    `<figcaption class="day__cap"><b class="day__name">${day.name}</b><span class="day__say" data-say>${day.end}</span></figcaption>`,
    `<div class="court" role="img" aria-label="${day.label}">`,
    '<svg viewBox="0 0 1000 1000" preserveAspectRatio="none" aria-hidden="true" focusable="false">',
    traded
      ? `<rect class="q-trade" data-trade x="${fill}" y="${top}" width="${exit - fill}" height="${height}"/>`
      : '',
    `<rect class="q-fill" data-box x="0" y="${HIGH}" width="${RANGE_X}" height="${LOW - HIGH}"/>`,
    `<path class="q-edge" data-edge d="M${RANGE_X} ${HIGH}H1000M${RANGE_X} ${LOW}H1000"/>`,
    traded
      ? `<path class="q-entry" data-entry d="M${fill} ${entry}H${exit}"/>`
      : '',
    `<path class="q-out" d="M${OUT_X} 0V1000"/>`,
    `<rect class="q-box" data-box x="0" y="${HIGH}" width="${RANGE_X}" height="${LOW - HIGH}"/>`,
    `<path class="q-price" data-price d="${d(path)}"/>`,
    traded
      ? `<path class="q-mark" data-mark="fill" d="M${fill} ${entry}h.01"/><path class="q-mark" data-mark="exit" d="M${exit} ${exitY}h.01"/>`
      : '',
    `<path class="q-now" data-now d="M${last[0]} ${last[1]}h.01"/>`,
    '</svg>',
    `<span class="q-n q-n--high" data-name="range">Range high</span><span class="q-n q-n--low" data-name="range">Range low</span>`,
    traded
      ? `<span class="q-word q-word--${side}" data-name="word" style="left:${fill / 10}%">${side === 'buy' ? 'Buy' : 'Short'}</span><span class="q-n q-n--stop q-n--stop-${side}" data-name="stop" style="left:${fill / 10}%">Stop</span>`
      : '',
    '</div>',
    `<p class="axis" aria-hidden="true"><span>30 minutes</span><span>Illustration, no prices</span><span data-out>15:55 ET</span></p>`,
    '</figure>',
  ]
    .filter(Boolean)
    .join('\n')
}

export type Bar = { hi: number; lo: number }

export function openingBars(): Bar[] {
  const path = buildDays().up.path.filter(([x]) => x <= RANGE_X)
  const y = (v: number) => +(((v - HIGH) / (LOW - HIGH)) * 1000).toFixed(1)
  const at = (x: number) => {
    const i = Math.min(Math.floor(x / STEP), path.length - 2)
    return (
      path[i][1] + ((path[i + 1][1] - path[i][1]) * (x - path[i][0])) / STEP
    )
  }
  const width = RANGE_X / BARS
  return Array.from({ length: BARS }, (_, i) => {
    const [from, to] = [i * width, (i + 1) * width]
    const seen = [
      at(from),
      at(to),
      ...path.filter(([x]) => x >= from && x <= to).map(([, v]) => v),
    ]
    return { hi: y(Math.min(...seen)), lo: y(Math.max(...seen)) }
  })
}

export function envelope(bars: Bar[]): Bar[] {
  return bars.map((_, i) => {
    const seen = bars.slice(0, i + 1)
    return {
      hi: Math.min(...seen.map((b) => b.hi)),
      lo: Math.max(...seen.map((b) => b.lo)),
    }
  })
}

function rangeMarkup(): string {
  const bars = openingBars()
  const env = envelope(bars)
  const x = (i: number) => +((i * 1000) / BARS).toFixed(1)
  const stair = (key: 'hi' | 'lo') =>
    `M0 ${env[0][key]}${env.map((e, i) => `V${e[key]}H${x(i + 1)}`).join('')}`
  return [
    `<svg viewBox="0 0 1000 1000" preserveAspectRatio="none" aria-hidden="true" focusable="false" data-env="${env.map((e) => `${e.hi}:${e.lo}`).join(',')}">`,
    '<rect class="q-fill" data-grow x="0" y="0" width="1000" height="1000"/>',
    `<path class="q-stair" data-stair d="${stair('hi')}"/><path class="q-stair" data-stair d="${stair('lo')}"/>`,
    ...bars.map(
      (b, i) =>
        `<path class="q-bar" data-bar d="M${+(x(i) + 500 / BARS).toFixed(1)} ${b.hi}V${b.lo}"/>`,
    ),
    '<rect class="q-box" data-grow x="0" y="0" width="1000" height="1000"/>',
    '</svg>',
  ].join('\n')
}

function table(s: Study, start: string): Table {
  const found = s.tables.find((t) => t.caption.startsWith(start))
  if (!found) throw new Error(`table "${start}" missing`)
  return found
}

function cells(t: Table, columns: string[]): Record<string, string>[] {
  const at = columns.map((c) => {
    const i = t.columns.indexOf(c)
    if (i < 0) throw new Error(`column "${c}" missing in "${t.caption}"`)
    return i
  })
  return t.rows.map((r) =>
    Object.fromEntries(columns.map((c, i) => [c, r[at[i]]])),
  )
}

const minus = (v: string) => v.replace(/^-/, '−')
const size = (v: string) => {
  const n = Math.abs(Number(v.replace(/[%,]/g, '')))
  if (!Number.isFinite(n)) throw new Error(`"${v}" is not a number`)
  return n
}

const SIDES: [string, string][] = [
  ['This strategy', 'strat'],
  ['Holding QQQ', 'hold'],
]
const PERIODS: [string, string][] = [
  ['Train', 'Tuned on'],
  ['Test', 'Judged on'],
]

const col = (way: 'up' | 'dn', v: string) =>
  `<div class="col col--${way}" data-col="${way === 'up' ? '' : '-'}${size(v)}" style="--v:${size(v)}"><i></i><b>${way === 'up' ? '+' : ''}${minus(v)}</b></div>`

function splitMarkup(s: Study): string {
  const rows = cells(table(s, 'Against simply holding QQQ'), [
    'Period',
    'What',
    'Return',
    'Max drawdown',
  ])
  const up = Math.max(...rows.map((r) => size(r.Return)))
  const down = Math.max(...rows.map((r) => size(r['Max drawdown'])))
  const halves = PERIODS.map(([period, tag]) => {
    const bars = SIDES.map(([what, key]) => {
      const r = rows.find((q) => q.What === what && q.Period.startsWith(period))
      if (!r) throw new Error(`${period}, ${what} missing`)
      if (r.Return.startsWith('-') || !r['Max drawdown'].startsWith('-'))
        throw new Error('the drawing expects returns up and drawdowns down')
      return [
        `<div class="pair pair--${key}">`,
        `<div class="pair__plot">${col('up', r.Return)}${col('dn', r['Max drawdown'])}</div>`,
        `<p class="pair__n">${what}</p>`,
        '</div>',
      ].join('')
    })
    const name = rows.find((r) => r.Period.startsWith(period))!.Period
    return `<div class="half half--${period.toLowerCase()}" role="group" aria-label="${name}"><p class="half__n"><b>${tag}</b><span>${name.replace(/^\w+ /, '')}</span></p><div class="pairs">${bars.join('')}</div></div>`
  })
  return `<div class="split" style="--up:${up};--down:${down}">\n${halves.join('\n')}\n</div>`
}

function tableMarkup(
  full: Table,
  keep: string[] = full.columns,
  caption = full.caption,
): string {
  const at = keep.map((c) => full.columns.indexOf(c))
  const t = {
    ...full,
    columns: keep,
    rows: full.rows.map((r) => at.map((i) => r[i])),
  }
  return [
    '<div class="scroll" tabindex="0" role="region" aria-label="' +
      caption +
      '">',
    `<table><caption>${caption}</caption>`,
    `<thead><tr>${t.columns.map((c) => `<th scope="col">${c}</th>`).join('')}</tr></thead>`,
    `<tbody>${t.rows
      .map(
        (r) =>
          `<tr${r[1] === 'Holding QQQ' ? ' class="is-hold"' : ''}>${r.map((c, i) => (i ? `<td>${minus(c)}</td>` : `<th scope="row">${c}</th>`)).join('')}</tr>`,
      )
      .join('\n')}</tbody></table></div>`,
  ].join('\n')
}

function yearsMarkup(s: Study): string {
  const rows = cells(table(s, 'By year'), ['Year', 'Sum of R'])
  if (rows.some((r) => Number(r['Sum of R']) < 0))
    throw new Error('a year below zero needs a box under the line')
  const top = Math.max(...rows.map((r) => size(r['Sum of R'])))
  return `<ol class="years" style="--top:${top}">\n${rows
    .map(
      (r) =>
        `<li${r.Year === '2024' ? ' class="is-cut"' : ''}><b>${r['Sum of R']}</b><i style="--v:${size(r['Sum of R'])}"></i><span>${r.Year}</span></li>`,
    )
    .join('\n')}\n</ol>`
}

export function withCourt(html: string, s: Study): string {
  const parts: Record<string, string> = {
    range: rangeMarkup(),
    days: Object.entries(buildDays())
      .map(([key, day]) => dayMarkup(key, day))
      .join('\n'),
    split: splitMarkup(s),
    against: tableMarkup(table(s, 'Against simply holding QQQ')),
    periods: tableMarkup(table(s, 'Tuning period'), [
      'Period',
      'Profit factor',
      'Trades',
    ]),
    run: `<p class="run">${s.run}</p>`,
    years: yearsMarkup(s),
    yearly: tableMarkup(table(s, 'By year')),
  }
  return Object.entries(parts).reduce(
    (page, [name, body]) => swap(page, name, body),
    html,
  )
}

if (process.argv[1]?.endsWith('qqq-court.ts')) {
  const file = join(process.cwd(), 'prototype/qqq-opening-range-breakout.html')
  const study = JSON.parse(
    readFileSync(
      join(
        process.cwd(),
        'src/content/studies/qqq-opening-range-breakout.json',
      ),
      'utf8',
    ),
  )
  writeFileSync(file, withCourt(readFileSync(file, 'utf8'), study))
}
