import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { swap } from './onebar-day'

type Coin = {
  coin: string
  side: string
  weight: number
  move14: number
}
type Rebalance = {
  rankingDay: string
  averageRankingDayNewBasket: number
  averageRankingDayOldBasket: number
  rebalances: number
  coins: Coin[]
}
type Table = { caption: string; columns: string[]; rows: string[][] }
type Study = { run: string; tables: Table[] }

const LANES = 14
const HALF_AXIS = 18
const FLAG = 'First published, wrong'
const CAPTIONS = {
  compared: 'Test period: first published against corrected',
  starts: 'Corrected test result by the day the five-day cycle starts',
  costs: 'Train against held-out test, by round-trip cost, before funding',
  years: 'Per year, costs and funding charged',
  others: 'Test period: other ways to hold the same coins',
  checks: 'Robustness checks on the test period',
}
const RANGE = 'Sharpe 95% range, a fifth on each day'
const FIFTH = 'A fifth on each day'

function need<T>(value: T | undefined | null, what: string): T {
  if (value === undefined || value === null) throw new Error(`${what} missing`)
  return value
}

function table(s: Study, caption: string): Table {
  return need(
    s.tables.find((t) => t.caption === caption),
    `table "${caption}"`,
  )
}

function row(t: Table, name: string): string[] {
  return need(
    t.rows.find((r) => r[0] === name),
    `row "${name}" of "${t.caption}"`,
  )
}

function checked(r: Rebalance): Rebalance {
  for (const key of [
    'rankingDay',
    'averageRankingDayNewBasket',
    'averageRankingDayOldBasket',
    'rebalances',
    'coins',
  ] as const)
    need(r[key], `rebalance.json key ${key}`)
  if (r.coins.length === 0) throw new Error('rebalance.json has no coins')
  return r
}

const minus = (text: string) => text.replace(/^-(?=\d)/, '−')
const signed = (n: number) => `${n < 0 ? '−' : '+'}${Math.abs(n).toFixed(2)}%`
const nb = (text: string) => `<span class="nb">${text}</span>`

function boardHtml({ coins }: Rebalance): string {
  const byName = coins.map((c) => c.coin).sort()
  return coins
    .map((c, i) => {
      const share = (Math.abs(c.move14) / HALF_AXIS) * 50
      const left = c.move14 < 0 ? 50 - share : 50
      const side =
        c.side === 'none' ? '' : `<span class="sr-only">, ${c.side}</span>`
      return `<li class="row row--${c.side}" style="--from:${byName.indexOf(c.coin) - i}"><b class="row__n">${i + 1}</b><span class="row__c">${c.coin}${side}</span><span class="row__b" aria-hidden="true"><i style="left:${left.toFixed(1)}%;width:${share.toFixed(1)}%"></i></span><span class="row__v">${signed(c.move14)}</span></li>`
    })
    .join('\n')
}

const towerHtml = ({ coins }: Rebalance) =>
  coins
    .map(
      (c, i) =>
        `<li class="row row--${c.side}"><b class="row__n">${i + 1}</b><span class="row__c">${c.coin}</span></li>`,
    )
    .join('\n')

function basketsHtml({ coins }: Rebalance): string {
  const plates = (side: string) =>
    coins
      .map((c, i) => ({ ...c, rank: i + 1, w: Math.abs(c.weight) }))
      .filter((c) => c.side === side)
      .map(
        (c) =>
          `<li class="plate" data-plate style="--w:${c.w}"><b>${c.rank}</b><span>${c.coin}</span><em>${c.w.toFixed(2)}%</em></li>`,
      )
      .join('\n')
  const rest = coins
    .map((c, i) => ({ ...c, rank: i + 1 }))
    .filter((c) => c.side === 'none')
    .map((c) => `<li><b>${c.rank}</b><span>${c.coin}</span></li>`)
    .join('\n')
  return `<div class="basket basket--long" data-basket="long"><h3>Long<small>top quarter</small></h3><ol start="1">
${plates('long')}
</ol></div>
<div class="basket basket--none" data-basket="none"><h3>Out<small>not held</small></h3><ol start="8">
${rest}
</ol></div>
<div class="basket basket--short" data-basket="short"><h3>Short<small>bottom quarter</small></h3><ol start="23">
${plates('short')}
</ol></div>`
}

const firstHtml = (s: Study) =>
  table(s, CAPTIONS.compared)
    .rows.map(
      ([name, first]) =>
        `<li class="wrong"><span class="wrong__h"><span class="wrong__k">${name}</span><span class="flag flag--top" aria-hidden="true">Wrong</span></span><b class="wrong__v">${nb(minus(first))}</b><span class="flag">${FLAG}</span></li>`,
    )
    .join('\n')

const tag = (text: string) => `<span class="tag">${text}</span>`

function lanesHtml(words: Record<number, string>): string {
  return Array.from({ length: LANES }, (_, i) => {
    const text = words[i] ? tag(words[i]) : ''
    return `<i class="lane" style="--i:${i}"><i class="slab">${text}</i></i>`
  }).join('')
}

function swapHtml(r: Rebalance, s: Study): string {
  const [, wrong, right] = need(
    table(s, CAPTIONS.compared).rows[0],
    'return row',
  )
  const fresh = signed(r.averageRankingDayNewBasket)
  const old = signed(r.averageRankingDayOldBasket)
  const days = r.rebalances
  const held = (side: string) => r.coins.filter((c) => c.side === side)
  const basket = [...held('long'), ...held('short')]
  if (basket.length !== LANES)
    throw new Error(`the new basket has ${basket.length} coins, not ${LANES}`)
  const oldLanes = lanesHtml({
    0: 'Old basket, still held',
    13: `Average of ${days} days`,
  })
  const newLanes = lanesHtml({
    0: 'New basket, too early',
    13: FLAG,
  })
  const column = (cls: string, words: (i: number) => string) =>
    `<div class="lanes ${cls}">${Array.from({ length: LANES }, (_, i) => `<i class="lane" style="--i:${i}"><i class="slab">${words(i) ? tag(words(i)) : ''}</i></i>`).join('')}</div>`
  const names: Record<number, string> = {
    0: 'Old basket',
    1: 'Long',
    7: 'Short',
  }
  const before = (i: number) => names[i] ?? ''
  const after = (i: number) => basket[i].coin
  const date = longDate(r.rankingDay)
  const board = (label: string, early: boolean) =>
    `<div class="days" role="img" aria-label="${label}"><div class="days__in" aria-hidden="true">
<b class="days__h">Day before</b><b class="days__h days__h--rank">Ranking day</b><b class="days__h">Next day</b>
${column('lanes--before', before)}
<div class="day"><div class="lanes lanes--old">${oldLanes}</div><b class="fig fig--old"><span class="fig__n">${old}</span></b>${early ? `<div class="lanes lanes--early" data-early>${newLanes}</div><b class="fig fig--early"><span class="fig__w">Wrong</span><span class="fig__n">${fresh}</span><span class="fig__w">Wrong</span></b>` : ''}</div>
${column('lanes--after', after)}
<span class="close">The close. The new basket is picked here</span>
<span class="eg">Coins: the new basket of ${date}, one real example that does not show the fault, cobalt long and black short. The figures are averages over ${days} ranking days.</span>
</div></div>`
  return `<article class="state state--first">
<h3 class="state__h">As first published, wrong</h3>
${board(`As first published, and wrong: the new basket is paid for the ranking day, before it was picked at that day's close. Its average for that day is ${fresh}, over ${days} ranking days.`, true)}
<p class="year"><span class="flag flag--top" aria-hidden="true">Wrong</span><span class="year__v">${nb(minus(wrong))}</span><span class="year__k"><b>a year</b><span class="flag">${FLAG}</span></span><span class="year__why">The new basket was paid for a day that had already happened. <span class="flag" aria-hidden="true">Wrong</span></span></p>
</article>
<article class="state state--fixed">
<h3 class="state__h">Corrected</h3>
${board(`Corrected: the old basket, still held, is paid for the ranking day. Its average for that day is ${old}, over ${days} ranking days. The new basket earns from the next day.`, false)}
<p class="year"><span class="year__v">${nb(minus(right))}</span><span class="year__k"><b>a year</b><span class="flag flag--ok">Corrected</span></span><span class="year__why">The old basket keeps its day. The new one earns from the next day.</span></p>
</article>`
}

const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
]

export function longDate(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number)
  return `${d} ${need(MONTHS[m - 1], 'month of ' + iso)} ${y}`
}

const percent = (text: string) => Number.parseFloat(text.replace('−', '-'))

function startsHtml(s: Study): string {
  const t = table(s, CAPTIONS.starts)
  const [lanes, sum] = [t.rows.slice(0, -1), need(t.rows.at(-1), 'start rows')]
  if (sum[0] !== FIFTH) throw new Error('the start-day summary row moved')
  const values = lanes.map((l) => percent(l[1]))
  const lo = Math.min(0, Math.floor(Math.min(...values) / 5) * 5)
  const hi = Math.ceil(Math.max(...values) / 5) * 5
  const at = (v: number) => (((v - lo) / (hi - lo)) * 100).toFixed(1)
  const bar = (v: number) =>
    `style="--from:${at(Math.min(0, v))}%;--to:${at(Math.max(0, v))}%;--zero:${at(0)}%"`
  const item = (cls: string, [name, ...rest]: string[], attr: string) => {
    const [head, ...note] = name.split(', ')
    const more = note.length
      ? `<span class="start__tag">${note
          .join(', ')
          .replace(/^the one first published/, 'the start day first published')
          .replace(/^./, (c) => c.toUpperCase())}</span>`
      : ''
    const [ret, sharpe, dd] = rest
    return `<li class="${cls}" ${attr}><b class="start__n">${head}${more}</b><span class="start__b" aria-hidden="true"><i></i></span><span class="start__v">${nb(minus(ret))}</span><span class="start__x"><span>${t.columns[2]} ${nb(minus(sharpe))}</span><span>${t.columns[3]} ${nb(minus(dd))}</span></span></li>`
  }
  const published = lanes.findIndex((l) => l[0].includes('first published'))
  if (published < 0) throw new Error('the published start day is missing')
  const list = lanes
    .map((l, i) =>
      item(
        `start${i === published ? ' start--first' : ''}`,
        l,
        `data-start ${bar(percent(l[1]))}`,
      ),
    )
    .join('\n')
  return `<ul class="starts" aria-label="${t.caption}" data-starts style="--zero:${at(0)}%">
${list}
${item('start start--sum', sum, bar(percent(sum[1])))}
</ul>`
}

function rangeHtml(s: Study): string {
  const [, text] = row(table(s, CAPTIONS.checks), RANGE)
  const [low, high] = text.split(' to ').map(percent)
  if (!(low < 0 && high > 0))
    throw new Error('the range no longer crosses zero: reword the verdict')
  const mid = percent(row(table(s, CAPTIONS.starts), FIFTH)[2])
  const lo = Math.floor(low)
  const hi = Math.ceil(high)
  const at = (v: number) => (((v - lo) / (hi - lo)) * 100).toFixed(1)
  const pair = text.split(' to ').map((v) => minus(v))
  return `<figure class="range">
<div role="img" aria-label="${RANGE}: ${pair[0]} to ${pair[1]}. The range includes zero. The Sharpe itself is ${minus(mid.toFixed(2))}."><div class="range__axis" aria-hidden="true" style="--zero:${at(0)}%;--from:${at(low)}%;--to:${at(high)}%;--mid:${at(mid)}%">
<i class="range__bar"></i><i class="range__est"></i><i class="range__zero"></i>
<span class="range__lo">${nb(pair[0])}</span><span class="range__hi">${nb(pair[1])}</span><span class="range__z">0</span><span class="range__m">${nb(minus(mid.toFixed(2)))}</span>
</div></div>
<figcaption>${RANGE}. The heavy line is zero, the thin line inside the bar is the Sharpe itself.</figcaption>
</figure>`
}

export function diffLines(run: string): [string, string] {
  const old = run.match(/^[ \t]+-[ \t]+(\S.*)$/m)?.[1]
  const fresh = run.match(/^[ \t]+\+[ \t]+(\S.*)$/m)?.[1]
  return [need(old, 'RUN.md removed line'), need(fresh, 'RUN.md added line')]
}

const diffHtml = (run: string) => {
  const [old, fresh] = diffLines(run)
  return `<pre class="diff" aria-label="The changed line: ${old} became ${fresh}"><code><del>${old}</del>
<ins>${fresh}</ins></code></pre>`
}

function tableHtml(t: Table, flagged = false): string {
  const head = t.columns
    .map((c, i) => {
      const label = flagged && c === 'First published' ? FLAG : c
      return `<th scope="col"${i ? ' class="num"' : ''}>${label}</th>`
    })
    .join('')
  const rows = t.rows
    .map(
      ([first, ...rest]) =>
        `<tr><th scope="row">${first}</th>${rest.map((v, j) => `<td class="num">${flagged && t.columns[j + 1] === 'First published' ? `<span class="flag flag--top" aria-hidden="true">Wrong</span>${nb(minus(v))}<span class="flag">Wrong</span>` : nb(minus(v))}</td>`).join('')}</tr>`,
    )
    .join('\n')
  return `<div class="scroll" tabindex="0" role="region" aria-label="${t.caption}"><table class="tbl"><caption>${t.caption}</caption><thead><tr>${head}</tr></thead><tbody>
${rows}
</tbody></table></div>`
}

export function withBoard(
  html: string,
  rebalance: Rebalance,
  s: Study,
  run: string,
): string {
  const r = checked(rebalance)
  const blocks: [string, string][] = [
    ['board', boardHtml(r)],
    ['baskets', basketsHtml(r)],
    ['tower', towerHtml(r)],
    ['first', firstHtml(s)],
    ['swap', swapHtml(r, s)],
    ['starts', startsHtml(s)],
    ['range', rangeHtml(s)],
    ['checks', tableHtml(table(s, CAPTIONS.checks))],
    ['diff', diffHtml(run)],
    ['others', tableHtml(table(s, CAPTIONS.others))],
    [
      'all',
      [
        `<p class="note">${need(s.run, 'study run')}</p>`,
        tableHtml(table(s, CAPTIONS.compared), true),
        tableHtml(table(s, CAPTIONS.costs)),
        tableHtml(table(s, CAPTIONS.years)),
      ].join('\n'),
    ],
  ]
  return blocks.reduce((page, [name, body]) => swap(page, name, body), html)
}

if (process.argv[1]?.endsWith('crypto-board.ts')) {
  const read = (file: string) =>
    JSON.parse(readFileSync(join(process.cwd(), file), 'utf8'))
  const page = join(process.cwd(), 'prototype/crypto-momentum.html')
  writeFileSync(
    page,
    withBoard(
      readFileSync(page, 'utf8'),
      read('src/content/studies/crypto-momentum-source/rebalance.json'),
      read('src/content/studies/crypto-momentum.json'),
      readFileSync(
        join(
          process.cwd(),
          'src/content/studies/crypto-momentum-source/RUN.md',
        ),
        'utf8',
      ),
    ),
  )
}
