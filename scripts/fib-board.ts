import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { swap } from './onebar-day'

type Table = { caption: string; columns: string[]; rows: string[][] }
type Tile = { label: string; value: string }
export type Study = { run: string; tiles: Tile[]; tables: Table[] }
type Range = { mid: number; lo: number; hi: number }
type Cell = {
  tf: string
  how: string
  text: string
  trades?: string
  corrected: boolean
}

const DOTS = 80
const AXIS = 10
const TOP = 0.3
const BOTTOM = -0.62
const WALK = 329
const PRICE = 316

function need<T>(value: T | undefined | null, what: string): T {
  if (value === undefined || value === null) throw new Error(`${what} missing`)
  return value
}

const table = (s: Study, start: string) =>
  need(
    s.tables.find((t) => t.caption.startsWith(start)),
    `table "${start}"`,
  )
const tile = (s: Study, label: string) =>
  need(
    s.tiles.find((t) => t.label === label),
    `tile "${label}"`,
  ).value
const minus = (text: string) => text.replace(/-(?=\d)/g, '−')
const nb = (text: string) => `<span class="nb">${text}</span>`

export function range(text: string): Range {
  const m = text.match(/^([+-][\d.]+) \[([+-][\d.]+), ([+-][\d.]+)\]/)
  if (!m) throw new Error(`"${text}" is not a mean with its range`)
  const [mid, lo, hi] = m.slice(1).map(Number)
  if (!(lo <= mid && mid <= hi)) throw new Error(`"${text}" is out of order`)
  return { mid, lo, hi }
}

const parts = (text: string) => {
  const m = need(text.match(/^(\S+) \[(\S+), (\S+)\]/), text)
  return m.slice(1).map(minus)
}

function box({ mid, lo, hi }: Range, top: number, bottom: number): string {
  if (hi > top || lo < bottom) throw new Error('range is off the axis')
  const at = (v: number) => (((top - v) / (top - bottom)) * 100).toFixed(2)
  return `--t:${at(hi)}%;--b:${(100 - Number(at(lo))).toFixed(2)}%;--m:${at(mid)}%`
}

function zones(s: Study): string {
  return table(s, 'Zone against a random walk')
    .rows.map(([tf, setups, text]) => {
      const r = range(text)
      if (r.lo > 0 || r.hi < 0)
        throw new Error(`the ${tf} zone range leaves zero: rewrite the page`)
      const [mid, lo, hi] = parts(text)
      return `<li class="col" style="${box(r, AXIS, -AXIS)}"><span class="col__plot" aria-hidden="true"><i class="col__bar"></i><i class="col__mid"></i></span><span class="col__n"><b>${tf}</b><strong>${mid}</strong><span>${nb(lo)} to ${nb(hi)}</span><small>${nb(setups)} setups</small></span></li>`
    })
    .join('\n')
}

export function stateOf(text: string, corrected: boolean): string {
  const { lo, hi } = range(text)
  if (lo > 0) throw new Error(`"${text}" is above zero: rewrite the page`)
  if (hi >= 0) return 'even'
  return corrected && text.includes('✔') ? 'lost' : 'low'
}

const SAYS: Record<string, string> = {
  lost: 'Below zero after a correction for 20 comparisons',
  low: 'Range below zero, before any correction',
  even: 'Range includes zero',
}

function cell(c: Cell, checked = false): string {
  const state = stateOf(c.text, c.corrected)
  const says =
    c.corrected && state === 'low'
      ? 'Range below zero, but not after a correction for 20 comparisons'
      : SAYS[state]
  const [mid, lo, hi] = parts(c.text)
  return `<label class="cell cell--${state}" style="${box(range(c.text), TOP, BOTTOM)}"><input type="radio" name="cell" data-tf="${c.tf}" data-how="${c.how}" data-mid="${mid}" data-lo="${lo}" data-hi="${hi}" data-says="${says}"${c.trades ? ` data-trades=", ${c.trades} trades"` : ''}${checked ? ' checked' : ''} /><span class="sr-only">${c.tf}, ${c.how}: </span><b>${mid}</b><span class="sr-only">, 95% range ${lo} to ${hi}. ${says}</span><i class="cell__plot" aria-hidden="true"><i class="cell__bar"></i></i></label>`
}

function closed(s: Study): string {
  const t = table(s, 'Mean R per trade after costs, by trade management')
  return t.columns
    .slice(2)
    .map(
      (how, k) =>
        `<div class="row"><p class="row__t">${how}</p><div class="row__cells">${t.rows
          .map((r) =>
            cell(
              {
                tf: r[0],
                how,
                text: r[k + 2],
                trades: k === 0 ? r[1] : undefined,
                corrected: true,
              },
              k === 0 && r[0] === 'M1',
            ),
          )
          .join('')}</div></div>`,
    )
    .join('\n')
}

const open = (s: Study) =>
  `<div class="row__cells">${table(
    s,
    'Mean R per trade after costs without the 21:55 close',
  )
    .rows.map(([tf, trades, text]) =>
      cell({
        tf,
        how: 'TP2 or stop, without the 21:55 close',
        text,
        trades,
        corrected: false,
      }),
    )
    .join('')}</div>`

function field(count: number, name: string, wide: number): string {
  const full = Math.floor(count / wide)
  const rest = count % wide
  const rows = full + (rest ? 1 : 0)
  const line = (y: number, n: number) => `M.5 ${y}.5h${n - 1}.01`
  const d = [
    ...Array.from({ length: full }, (_, y) => line(y, wide)),
    ...(rest ? [line(full, rest)] : []),
  ].join('')
  return `<svg class="field field--${name}" viewBox="0 0 ${wide} ${rows}" aria-hidden="true" focusable="false"><path d="${d}" /></svg>`
}

function checks(s: Study): string {
  const rows = table(s, 'v2.02 against v2.01').rows
  const alerts = need(
    rows.find((r) => r[0] === 'Alerts with the new option off'),
    'alerts row',
  )[1]
  const extra = need(
    rows.find((r) => r[0] === 'Extra alerts with the option on'),
    'extra alerts row',
  )[1]
  const same = need(alerts.match(/^([\d,]+) identical$/), alerts)[1]
  const [, hit, of] = need(
    extra.match(/^(\d+) of (\d+) match a replay$/),
    extra,
  )
  if (hit !== of) throw new Error('not every extra alert matches')
  const num = (t: string) => Number(t.replaceAll(',', ''))
  return `<div class="same"><p class="same__n"><strong>${same}</strong> <span>alerts identical</span></p>${field(num(same), 'same', DOTS)}<p>Alerts with the new option off, v2.02 against v2.01 in the M1 tester run. One dot is one alert.</p></div>
<div class="extra"><p class="same__n"><strong>${hit} of ${of}</strong> <span>match a replay</span></p>${field(num(hit), 'extra', DOTS / 2)}<p>Extra alerts with the option on.</p></div>`
}

const tiles = (s: Study) =>
  [
    'Ticks in the v2.02 M1 tester run',
    'Ticks in the v2 H1 visual replay',
    'v2 native checks passed',
    'v2 compile in MetaEditor',
  ]
    .map(
      (label) =>
        `<div><dt>${label}</dt><dd>${tile(s, label).split(', ').map(nb).join(', ')}</dd></div>`,
    )
    .join('\n')

const tables = (s: Study) =>
  s.tables
    .map(
      (t) =>
        `<div class="scroll" tabindex="0" role="region" aria-label="${t.caption.split(' [')[0]}"><table><caption>${t.caption}. Backtests are not a promise of future results.</caption><thead><tr>${t.columns.map((c) => `<th scope="col">${c}</th>`).join('')}</tr></thead><tbody>${t.rows
          .map(
            ([h, ...cells]) =>
              `<tr><th scope="row">${h}</th>${cells.map((c) => `<td>${minus(c)}</td>`).join('')}</tr>`,
          )
          .join('')}</tbody></table></div>`,
    )
    .join('\n')

export function walk(seed: number): string {
  let s = seed
  const next = () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0
    return s / 2 ** 32
  }
  const steps = 90
  const points = [0]
  for (let i = 0; i < steps; i++)
    points.push(points[i] + (next() < 0.5 ? -1 : 1) * 38)
  return points
    .map((y, i) => `${((i / steps) * 1000).toFixed(1)},${y}`)
    .join(' ')
}

const pair = () =>
  `<svg class="duel__svg" viewBox="0 -500 1000 1000" preserveAspectRatio="none" aria-hidden="true" focusable="false"><polyline class="duel__walk" data-line points="${walk(WALK)}" /><polyline class="duel__price" data-line points="${walk(PRICE)}" /></svg>`

export function withBoard(html: string, s: Study): string {
  const bodies: Record<string, string> = {
    pair: pair(),
    zones: zones(s),
    closed: closed(s),
    open: open(s),
    run: `<p class="run">${s.run}</p>`,
    checks: checks(s),
    tiles: tiles(s),
    tables: tables(s),
  }
  return Object.entries(bodies).reduce(
    (page, [name, body]) => swap(page, name, body),
    html,
  )
}

if (process.argv[1]?.endsWith('fib-board.ts')) {
  const page = join(process.cwd(), 'prototype/fibonacci-bos-indicator.html')
  const study = JSON.parse(
    readFileSync(
      join(process.cwd(), 'src/content/studies/fibonacci-bos-indicator.json'),
      'utf8',
    ),
  )
  writeFileSync(page, withBoard(readFileSync(page, 'utf8'), study))
}
