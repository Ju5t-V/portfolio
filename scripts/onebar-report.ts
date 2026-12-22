import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import {
  amount,
  compact,
  day,
  groupDigits,
  money,
} from '../src/components/work/backtest-format'
import type { Backtest } from './mt5-report'
import { swap } from './onebar-day'
import { DETAILS, H, W, curveGeometry } from './xauusd-curve'

export const HELD_OUT_LAST = 2019

const CAVEAT =
  'A backtest on MetaQuotes demo price history, not a promise of future results. The later years were used to develop the EA, so most of this report is in-sample.'

const figure = (value: string) =>
  groupDigits(value).replace(
    /(\S+)(?: (\(.*\)))?$/,
    (_, n: string, extra?: string) =>
      `<span class="nb">${n}</span>${extra ? ` <span class="nb">${extra}</span>` : ''}`,
  )

const ZOOM = { from: 2019, to: 2020, lo: 18000, hi: 23000, step: 1000 }

const hours = (hms: string) => {
  const [h, m, s] = hms.split(':').map(Number)
  return +(h + m / 60 + s / 3600).toFixed(2)
}

const slot = (b: Backtest) => W / b.years.length

const cutX = (b: Backtest) =>
  +(slot(b) * b.years.findIndex((r) => r.year > HELD_OUT_LAST)).toFixed(1)

function geometry(b: Backtest) {
  const { top, step } = curveGeometry(b)
  const w = slot(b)
  const y = (v: number) => +(H - (v / top) * H).toFixed(1)
  const candles = b.years.map((r, i) => {
    const start = i ? b.years[i - 1].end : b.deposit
    const [hi, lo] = [Math.max(start, r.end), Math.min(start, r.end)]
    const height = Math.max(3, y(lo) - y(hi))
    return {
      r,
      i,
      start,
      rising: r.end >= start,
      x: +(i * w + w * 0.2).toFixed(1),
      w: +(w * 0.6).toFixed(1),
      y: +(y(hi) - (height - (y(lo) - y(hi))) / 2).toFixed(1),
      height: +height.toFixed(1),
    }
  })
  const first = b.years[0].year
  const last = b.years.at(-1)!.year
  const line = b.curve
    .map((p) => {
      const yr = Number(p.t.slice(0, 4))
      const from = Date.parse(`${yr}-01-01`)
      const to = yr === last ? Date.parse(b.to) : Date.parse(`${yr + 1}-01-01`)
      const x = (yr - first + (Date.parse(p.t) - from) / (to - from)) * w
      return [x, y(p.b)] as const
    })
    .map(([x, py], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${py.toFixed(1)}`)
    .join('')
  return { top, step, y, w, candles, line }
}

function chart(b: Backtest, withLine: boolean) {
  const { top, step, y, candles, line } = geometry(b)
  const grid = withLine
    ? Array.from({ length: 5 }, (_, i) => i * step)
    : [0, 2 * step, 4 * step]
  const label = withLine
    ? `Balance from ${money(b.deposit, b.currency)} to ${money(b.curve.at(-1)!.b, b.currency)}, one candle for each calendar year and one thin line for the weekly balance`
    : `The same ${b.years.length} yearly candles, split between the years that were held out and the years used to develop the EA`
  const out = [
    `<div class="ob-plot" role="img" aria-label="${label}">`,
    `<svg aria-hidden="true" focusable="false" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none">`,
    ...(withLine
      ? []
      : [
          `<rect class="ob-side" x="0" y="0" width="${cutX(b)}" height="${H}"/>`,
        ]),
    `<line class="ob-deposit" x1="0" x2="${W}" y1="${y(b.deposit)}" y2="${y(b.deposit)}"/>`,
    ...(withLine
      ? [
          `<defs><clipPath id="ob-draw"><rect data-draw x="0" y="0" width="${W}" height="${H}"/></clipPath></defs>`,
          `<path class="ob-week" clip-path="url(#ob-draw)" d="${line}"/>`,
        ]
      : []),
    `<g data-candles>`,
    ...candles.map(
      (c) =>
        `<rect class="ob-c ${c.rising ? 'ob-c--up' : 'ob-c--dn'}" x="${c.x}" y="${c.y}" width="${c.w}" height="${c.height}"/>`,
    ),
    '</g>',
    ...(withLine
      ? []
      : [
          `<line class="ob-cut" data-cut x1="${cutX(b)}" x2="${cutX(b)}" y1="0" y2="${H}"/>`,
        ]),
    '</svg>',
    ...grid.map(
      (v) =>
        `<span class="ob-y" style="top:${(100 - (v / top) * 100).toFixed(1)}%" aria-hidden="true">${compact(v)}</span>`,
    ),
    ...candles.map(
      (c) =>
        `<span class="ob-x${c.i % 2 ? ' ob-x--alt' : ''}" style="left:${(((c.i + 0.5) / candles.length) * 100).toFixed(2)}%" aria-hidden="true">${c.r.year}</span>`,
    ),
    ...(withLine
      ? candles.map(
          (c) =>
            `<button class="ob-pick" type="button" hidden data-year="${c.r.year}" style="left:${((c.i / candles.length) * 100).toFixed(2)}%;width:${(100 / candles.length).toFixed(2)}%" aria-pressed="false" aria-label="${c.r.year}, ${c.rising ? 'rising' : 'falling'} year: balance from ${money(c.start, b.currency)} to ${money(c.r.end, b.currency)}, net ${amount(c.r.net)}, ${c.r.trades} trades"></button>`,
        )
      : []),
    '</div>',
    key(withLine),
  ]
  return out.join('\n')
}

const key = (withLine: boolean) =>
  `<p class="key">${[
    '<span><i class="sw sw--up"></i>Rising year</span>',
    '<span><i class="sw sw--dn"></i>Falling year</span>',
    ...(withLine
      ? ['<span><i class="sw sw--week"></i>Weekly balance</span>']
      : ['<span><i class="sw sw--cut"></i>End of the held-out years</span>']),
    '<span><i class="sw sw--dep"></i>The deposit</span>',
  ].join('')}</p>`

function zoom(b: Backtest) {
  const { from, to, lo, hi, step } = ZOOM
  const { candles } = geometry(b)
  const years = candles.filter((c) => c.r.year >= from && c.r.year <= to)
  const y = (v: number) => +(H - ((v - lo) / (hi - lo)) * H).toFixed(1)
  const w = W / years.length
  const line = b.curve
    .filter((p) => +p.t.slice(0, 4) >= from && +p.t.slice(0, 4) <= to)
    .map((p, i) => {
      const yr = +p.t.slice(0, 4)
      const start = Date.parse(`${yr}-01-01`)
      const at =
        yr -
        from +
        (Date.parse(p.t) - start) / (Date.parse(`${yr + 1}-01-01`) - start)
      return `${i ? 'L' : 'M'}${(at * w).toFixed(1)} ${y(p.b)}`
    })
    .join('')
  const pct = (v: number) => `${(v / 10).toFixed(2)}%`
  return [
    '<figure class="ob-fig ob-zoom">',
    `<p class="ob-zoom__t"><b>${from} and ${to}, enlarged</b> <span>Own scale: ${compact(lo)} to ${compact(hi)}, not from zero</span></p>`,
    `<div class="ob-plot" role="img" aria-label="${years.map((c) => `${c.r.year} fell from ${money(c.start, b.currency)} to ${money(c.r.end, b.currency)}`).join('. ')}. Enlarged on its own scale from ${compact(lo)} to ${compact(hi)}">`,
    `<svg aria-hidden="true" focusable="false" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none">`,
    ...years.map(
      (c, i) =>
        `<rect class="ob-z" x="${i * w + w * 0.12}" y="${y(c.start)}" width="${w * 0.76}" height="${+(y(c.r.end) - y(c.start)).toFixed(1)}"/>`,
    ),
    `<path class="ob-week" d="${line}"/>`,
    '</svg>',
    ...Array.from(
      { length: (hi - lo) / step + 1 },
      (_, i) => lo + i * step,
    ).map(
      (v) =>
        `<span class="ob-y" style="top:${(y(v) / 4).toFixed(1)}%" aria-hidden="true">${compact(v)}</span>`,
    ),
    ...years.map(
      (c, i) =>
        `<span class="ob-x" style="left:${pct((i + 0.5) * w)}" aria-hidden="true">${c.r.year}<b class="ob-fall">Falling, ${amount(c.r.net)}</b></span>`,
    ),
    '</div>',
    '<p class="key"><span><i class="sw sw--dn"></i>Falling year</span><span><i class="sw sw--week"></i>Weekly balance</span></p>',
    `<figcaption>The same two candles as above. ${CAVEAT}</figcaption>`,
    '</figure>',
  ].join('\n')
}

export function reportHtml(b: Backtest): string {
  const f: Record<string, string> = b.figures
  const last = b.years.at(-1)!.year
  const run = `${b.expert} v1.21 on ${b.symbol} ${b.timeframe}, ${day(b.from)} to ${day(b.to)}, ${b.quality}, ${money(b.deposit, b.currency)} deposit, leverage ${b.leverage}, ${b.server}.`
  return [
    '<section class="ob-bt" aria-label="Strategy Tester report">',
    '<p class="ob-caveat">Backtest · not a promise of future results · most of this report is in-sample</p>',
    `<p class="ob-run">${run}</p>`,
    '<dl class="ob-tiles">',
    `<div><dt>Net profit, ${b.currency}</dt><dd>${figure(f['Total Net Profit'])}</dd><dd class="ob-cav">${CAVEAT}</dd></div>`,
    `<div><dt>Profit factor</dt><dd>${figure(f['Profit Factor'])}</dd></div>`,
    `<div><dt>Trades</dt><dd>${figure(f['Total Trades'])}</dd></div>`,
    `<div class="ob-dd"><dt>Max equity drawdown</dt><dd>${figure(f['Equity Drawdown Relative'])}<small>relative</small></dd><dd>${figure(f['Equity Drawdown Maximal'])}<small>in money</small></dd><dd class="ob-cav">${CAVEAT}</dd></div>`,
    '</dl>',
    '<figure class="ob-fig" data-candle-chart>',
    chart(b, true),
    '<p class="ob-read" data-read hidden></p>',
    `<figcaption>${CAVEAT} Each candle runs from the balance at the start of a year to the balance at its end. It has no wicks: the weekly balance is not a year's true high and low. The thin line is the weekly balance, after the last trade of each week. Every year gets the same width, and the last year ends on ${day(b.to)}. <a href="assets/onebar-gold-ea.json">The weekly data (JSON)</a></figcaption>`,
    '</figure>',
    zoom(b),
    '<div class="ob-scroll" tabindex="0" role="region" aria-label="Results by year">',
    '<table class="ob-table ob-years">',
    '<caption>Results by year. A backtest, not a promise of future results. Most of this report is in-sample.</caption>',
    `<thead><tr><th scope="col">Year</th><th scope="col">Trades</th><th scope="col">Net, ${b.currency}</th><th scope="col">End balance, ${b.currency}</th></tr></thead>`,
    '<tbody>',
    ...b.years.map(
      (r) =>
        `<tr${r.net < 0 ? ' class="is-loss"' : ''}><th scope="row">${r.year === last ? `${r.year} (to ${day(b.to).slice(0, -5)})` : r.year}${r.net < 0 ? ' <small>falling</small>' : ''}</th><td>${r.trades}</td><td>${amount(r.net)}</td><td>${amount(r.end)}</td></tr>`,
    ),
    '</tbody>',
    '</table>',
    '</div>',
    '<details class="ob-details">',
    '<summary>All report figures and inputs</summary>',
    '<div class="ob-scroll" tabindex="0" role="region" aria-label="All report figures and inputs">',
    '<table class="ob-table">',
    '<caption>Strategy Tester figures. A backtest, not a promise of future results. Most of this report is in-sample.</caption>',
    '<tbody>',
    ...DETAILS.map(
      (key) =>
        `<tr><th scope="row">${key}</th><td>${groupDigits(f[key])}</td></tr>`,
    ),
    ...Object.entries(b.inputs).map(
      ([key, value]) => `<tr><th scope="row">${key}</th><td>${value}</td></tr>`,
    ),
    '</tbody>',
    '</table>',
    '</div>',
    '</details>',
    '</section>',
  ].join('\n')
}

export function splitHtml(b: Backtest): string {
  const cut = b.years.findIndex((r) => r.year > HELD_OUT_LAST)
  const held = `${b.years[0].year} to ${HELD_OUT_LAST}`
  const used = `${b.years[cut].year} to ${b.years.at(-1)!.year}`
  return [
    '<figure class="ob-fig ob-split">',
    '<p class="ob-caveat">Backtest · not a promise of future results · most of this report is in-sample</p>',
    '<div class="ob-groups" aria-hidden="true">',
    `<span style="flex:${cut}">Held out · ${held}</span><span style="flex:${b.years.length - cut}">Used to develop · ${used}</span>`,
    '</div>',
    chart(b, false),
    `<figcaption>The same yearly candles as above, cut where the held-out years end. ${CAVEAT}</figcaption>`,
    '</figure>',
  ].join('\n')
}

export function holdHtml(b: Backtest): string {
  const f: Record<string, string> = b.figures
  const row = (label: string, value: string) =>
    `<div style="--h: ${hours(value)}"><dt>${label}</dt><dd class="nb">${value}</dd></div>`
  return [
    '<dl class="ob-hold">',
    row('Longest hold', f['Maximal position holding time']),
    row('Average hold', f['Average position holding time']),
    '</dl>',
    '<p class="ob-day"><i class="sw sw--day"></i>One daily candle, 24 hours <i class="sw sw--trade"></i>The hold</p>',
  ].join('\n')
}

export function runHtml(b: Backtest): string {
  const nb = (text: string) => `<span class="nb">${text}</span>`
  return `${b.expert} ${nb('v1.21')}, long only, no trend filter, compiled defaults, ${nb(`${b.symbol} ${b.timeframe}`)}, ${nb(b.from)} to ${nb(b.to)}, MetaQuotes demo history`
}

export function withReport(html: string, b: Backtest): string {
  return [
    ['run', runHtml],
    ['hold', holdHtml],
    ['report', reportHtml],
    ['split', splitHtml],
  ].reduce(
    (page, [name, make]) =>
      swap(page, name as string, (make as (b: Backtest) => string)(b)),
    html,
  )
}

if (process.argv[1]?.endsWith('onebar-report.ts')) {
  const root = process.cwd()
  const data: Backtest = JSON.parse(
    readFileSync(join(root, 'src/content/studies/onebar-gold-ea.json'), 'utf8'),
  )
  const page = join(root, 'prototype/onebar-gold-ea.html')
  writeFileSync(page, withReport(readFileSync(page, 'utf8'), data))
}
