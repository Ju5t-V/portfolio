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

export const W = 1000
export const H = 400

function niceMax(max: number): { top: number; step: number } {
  const step = 10 ** Math.floor(Math.log10(max / 4))
  const nice =
    [1, 2, 2.5, 4, 5, 10].map((m) => m * step).find((s) => s * 4 >= max) ??
    step * 10
  return { top: nice * 4, step: nice }
}

export function curveGeometry({ curve, from, to }: Backtest) {
  const t0 = Date.parse(from)
  const span = Date.parse(to) - t0
  const { top, step } = niceMax(Math.max(...curve.map((p) => p.b)))
  const xs = curve.map((p) => ((Date.parse(p.t) - t0) / span) * W)
  const ys = curve.map((p) => H - (p.b / top) * H)
  const line = xs
    .map((x, i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${ys[i].toFixed(1)}`)
    .join('')
  return { top, step, xs, ys, line }
}

const TILES = [
  ['Total Net Profit', 'Net profit'],
  ['Profit Factor', 'Profit factor'],
  ['Total Trades', 'Trades'],
] as const

const DRAWDOWNS = [
  ['Equity Drawdown Relative', 'relative'],
  ['Equity Drawdown Maximal', 'in money'],
] as const

const CAVEAT =
  '<dd class="bt-cav">A backtest on demo price history, not a promise of future results.</dd>'

const figure = (value: string) =>
  groupDigits(value).replace(
    /(\S+)(?: (\(.*\)))?$/,
    (_, n: string, extra?: string) =>
      `<span class="nb">${n}</span>${extra ? ` <span class="nb">${extra}</span>` : ''}`,
  )

export const DETAILS = [
  'Gross Profit',
  'Gross Loss',
  'Expected Payoff',
  'Recovery Factor',
  'Balance Drawdown Maximal',
  'Balance Drawdown Relative',
  'Equity Drawdown Maximal',
  'Equity Drawdown Relative',
  'Profit Trades (% of total)',
  'Loss Trades (% of total)',
  'Short Trades (won %)',
  'Long Trades (won %)',
  'Largest profit trade',
  'Largest loss trade',
  'Average profit trade',
  'Average loss trade',
  'Maximum consecutive wins ($)',
  'Maximum consecutive losses ($)',
  'Average position holding time',
  'Maximal position holding time',
] as const

function lossFigures(backtest: Backtest): string[] {
  const { currency, curve, years } = backtest
  return years.flatMap((r, i) => {
    if (r.net >= 0) return []
    const start = i ? years[i - 1].end : backtest.deposit
    const pts = curve.filter((p) => p.t.startsWith(String(r.year)))
    const lo = Math.min(start, r.end, ...pts.map((p) => p.b))
    const hi = Math.max(start, r.end, ...pts.map((p) => p.b))
    const pad = (hi - lo) * 0.1
    const y = (v: number) =>
      (((hi + pad - v) / (hi - lo + 2 * pad)) * 200).toFixed(1)
    const x = (t: string) =>
      (
        ((Date.parse(t) - Date.parse(`${r.year}-01-01`)) / (365 * 864e5)) *
        1000
      ).toFixed(1)
    const d = pts.map((p, k) => `${k ? 'L' : 'M'}${x(p.t)} ${y(p.b)}`).join('')
    const text = `${r.year}, a losing year, on its own scale: the balance went from ${money(start, currency)} to ${money(r.end, currency)}`
    return [
      `<figure class="bt-loss"><svg viewBox="0 0 1000 200" preserveAspectRatio="none" role="img" aria-label="${text}"><line class="bt-deposit" x1="0" x2="1000" y1="${y(start)}" y2="${y(start)}"/><path class="bt-line bt-line--loss" d="${d}"/></svg><figcaption>${text}.</figcaption></figure>`,
    ]
  })
}

export function reportHtml(backtest: Backtest): string {
  const { currency, curve } = backtest
  const figures: Record<string, string> = backtest.figures
  const { top, step, xs, ys, line } = curveGeometry(backtest)
  const last = curve.length - 1
  const t0 = Date.parse(backtest.from)
  const span = Date.parse(backtest.to) - t0
  const run = `${backtest.expert} on ${backtest.symbol} ${backtest.timeframe}, ${day(backtest.from)} to ${day(backtest.to)}, ${backtest.quality}, ${money(backtest.deposit, currency)} deposit, leverage ${backtest.leverage}, ${backtest.server}.`
  const label = `Balance from ${money(curve[0].b, currency)} on ${day(curve[0].t)} to ${money(curve[last].b, currency)} on ${day(curve[last].t)}, one point per week`
  const y = (v: number) => H - (v / top) * H
  const grid = Array.from({ length: 5 }, (_, i) => i * step)
  const startYear = Number(backtest.from.slice(0, 4))
  const years = Array.from(
    { length: Number(backtest.to.slice(0, 4)) - startYear + 1 },
    (_, i) => startYear + i,
  )
  const toYear = Number(backtest.to.slice(0, 4))
  const area = `${line}L${xs[last].toFixed(1)} ${H}L${xs[0].toFixed(1)} ${H}Z`
  return [
    '<section class="bt" aria-label="Strategy Tester report">',
    '<p class="bt-caveat">Backtest · not a promise of future results</p>',
    `<p class="bt-run">${run}</p>`,
    '<dl class="bt-tiles">',
    ...TILES.map(
      ([key, name]) =>
        `<div><dt>${name}${key === 'Total Net Profit' ? `, ${currency}` : ''}</dt><dd>${figure(figures[key])}</dd>${key === 'Total Net Profit' ? CAVEAT : ''}</div>`,
    ),
    `<div class="bt-dd"><dt>Max equity drawdown</dt>${DRAWDOWNS.map(([key, how]) => `<dd>${figure(figures[key])}<small>${how}</small></dd>`).join('')}${CAVEAT}</div>`,
    '</dl>',
    '<figure class="bt-fig">',
    `<div class="bt-chart" data-curve data-top="${top}" data-from="${backtest.from}" data-to="${backtest.to}">`,
    `<div class="bt-plot" role="img" aria-label="${label}" data-plot>`,
    `<svg aria-hidden="true" focusable="false" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none">`,
    `<defs><clipPath id="bt-below"><rect x="0" y="${ys[0].toFixed(1)}" width="${W}" height="${(H - ys[0]).toFixed(1)}"/></clipPath><clipPath id="bt-draw"><rect data-draw x="0" y="0" width="${W}" height="${H}"/></clipPath></defs>`,
    ...grid.map(
      (v) =>
        `<line class="bt-grid" x1="0" x2="${W}" y1="${y(v).toFixed(1)}" y2="${y(v).toFixed(1)}"/>`,
    ),
    `<line class="bt-deposit" x1="0" x2="${W}" y1="${ys[0].toFixed(1)}" y2="${ys[0].toFixed(1)}"/>`,
    `<g clip-path="url(#bt-draw)"><path class="bt-area" d="${area}"/><path class="bt-line" d="${line}"/><path class="bt-line bt-line--loss" d="${line}" clip-path="url(#bt-below)"/></g>`,
    '</svg>',
    ...grid.map(
      (v) =>
        `<span class="bt-y" style="top:${(100 - (v / top) * 100).toFixed(1)}%" aria-hidden="true">${compact(v)}</span>`,
    ),
    ...years.map((yr) => {
      const left = ((Date.parse(`${yr}-01-01`) - t0) / span) * 100
      return `<span class="bt-x" style="left:${left.toFixed(1)}%" aria-hidden="true">${yr}</span>`
    }),
    `<span class="bt-dep" style="top:${((ys[0] / H) * 100).toFixed(1)}%" aria-hidden="true">Deposit</span>`,
    `<span class="bt-dot" style="left:${(xs[last] / 10).toFixed(1)}%;top:${((ys[last] / H) * 100).toFixed(1)}%" aria-hidden="true"></span>`,
    `<p class="bt-tip" data-side="${xs[last] > W / 2 ? 'left' : 'right'}" data-v="${ys[last] < H / 2 ? 'below' : 'above'}" style="left:${(xs[last] / 10).toFixed(1)}%;top:${((ys[last] / H) * 100).toFixed(1)}%" aria-hidden="true"><strong>${money(curve[last].b, currency)}</strong><span>Week to ${day(curve[last].t)}</span></p>`,
    '</div>',
    '</div>',
    '<figcaption>A backtest on MetaQuotes demo price history, not a promise of future results. Balance after the last trade of each week. The deposit line is dashed and the part of the curve under it is red. The detail table below has the report&#39;s exact drawdowns. <a href="assets/xauusd-backtest.json" data-curve-data>The weekly data (JSON)</a></figcaption>',
    '</figure>',
    ...lossFigures(backtest),
    '<div class="bt-scroll" tabindex="0" role="region" aria-label="Results by year">',
    '<table class="bt-table bt-years">',
    '<caption>Results by year</caption>',
    `<thead><tr><th scope="col">Year</th><th scope="col">Trades</th><th scope="col">Net, ${currency}</th><th scope="col">End balance, ${currency}</th></tr></thead>`,
    '<tbody>',
    ...backtest.years.map(
      (r) =>
        `<tr${r.net < 0 ? ' class="is-loss"' : ''}><th scope="row">${r.year === toYear ? `${r.year} (to ${day(backtest.to).slice(0, -5)})` : r.year}</th><td>${r.trades}</td><td>${amount(r.net)}</td><td>${amount(r.end)}</td></tr>`,
    ),
    '</tbody>',
    '</table>',
    '</div>',
    '<details class="bt-details">',
    '<summary>All report figures and inputs</summary>',
    '<div class="bt-scroll" tabindex="0" role="region" aria-label="All report figures and inputs">',
    '<table class="bt-table">',
    '<caption class="sr-only">Strategy Tester figures</caption>',
    '<tbody>',
    ...DETAILS.map(
      (key) =>
        `<tr><th scope="row">${key}</th><td>${groupDigits(figures[key])}</td></tr>`,
    ),
    ...Object.entries(backtest.inputs).map(
      ([key, value]) => `<tr><th scope="row">${key}</th><td>${value}</td></tr>`,
    ),
    '</tbody>',
    '</table>',
    '</div>',
    '</details>',
    '</section>',
  ].join('\n')
}

const START = '<!--report-->'
const END = '<!--/report-->'

export function withReport(html: string, backtest: Backtest): string {
  const from = html.indexOf(START)
  const to = html.indexOf(END)
  if (from < 0 || to < from) throw new Error('report markers missing')
  return `${html.slice(0, from + START.length)}\n${reportHtml(backtest)}\n${html.slice(to)}`
}

if (process.argv[1]?.endsWith('xauusd-curve.ts')) {
  const root = process.cwd()
  const data: Backtest = JSON.parse(
    readFileSync(join(root, 'src/content/xauusd-backtest.json'), 'utf8'),
  )
  const page = join(root, 'prototype/xauusd-breakout-systems.html')
  writeFileSync(page, withReport(readFileSync(page, 'utf8'), data))
}
