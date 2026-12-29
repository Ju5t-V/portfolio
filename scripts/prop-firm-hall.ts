import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import type study from '../src/content/studies/prop-firm-research.json'
import { swap } from './onebar-day'

type Study = typeof study
type Stand = { path: number[]; stopped: boolean }

const SPOTS = [6, 18]
const SEED = 13

function pick(from: number, count: number, seed: number): Set<number> {
  const order = Array.from({ length: from }, (_, i) => i)
  let s = seed
  for (let i = from - 1; i > 0; i--) {
    s = (s * 48271) % 2147483647
    const j = s % (i + 1)
    ;[order[i], order[j]] = [order[j], order[i]]
  }
  return new Set(order.slice(0, count))
}

export function rooms(s: Study): Stand[][] {
  let crowd: number[][] = Array.from({ length: s.rules }, () => [])
  const out = s.gates.map(({ name, stopped }, k) => {
    if (stopped > crowd.length) throw new Error(`${name} stops too many`)
    const go = pick(crowd.length, crowd.length - stopped, SEED + k * 7)
    const room = crowd.map((path, i) => ({ path, stopped: !go.has(i) }))
    crowd = room.flatMap((r, i) => (r.stopped ? [] : [[...r.path, i]]))
    return room
  })
  if (crowd.length !== SPOTS.length)
    throw new Error(`${crowd.length} left, ${SPOTS.length} drawn`)
  return [...out, crowd.map((path) => ({ path, stopped: false }))]
}

const cell = (peg = '') => `<i class="cell">${peg}</i>`
const pegHtml = (path: number[], out: boolean) =>
  `<b class="peg${out ? ' is-out' : ''}" data-path="${path.join(' ')}"></b>`

function barHtml(name: string, text: string, kind: string): string {
  return `<div class="bar bar--${kind}" data-bar><p class="bar__t"><strong>${name}</strong> <span>${text}</span></p><i class="bar__door" data-door aria-hidden="true"></i></div>`
}

function hallHtml(s: Study): string {
  const all = rooms(s)
  const blocks = s.gates.map(({ name, stopped, what }, k) => {
    const cells = all[k].map((r) =>
      cell(r.stopped ? pegHtml(r.path, true) : ''),
    )
    return `<div class="room" data-room aria-hidden="true">${cells.join('')}</div>
${barHtml(name, `${stopped} ${what}`, k ? 'gate' : 'aside')}`
  })
  const last = all[s.gates.length]
  const places = Array.from({ length: s.target }, (_, i) => {
    const at = SPOTS.indexOf(i)
    return cell(at < 0 ? '' : pegHtml(last[at].path, false))
  })
  return `${blocks.join('\n')}
<div class="room room--end" data-room role="img" aria-label="${s.target} places, ${last.length} taken">${places.join('')}</div>
${barHtml('Payout tests', 'nothing gets through', 'shut')}
<div class="paid"><p>Passed: ${s.payout.reduce((n, p) => n + p.passed, 0)}</p></div>`
}

function crowdHtml(s: Study): string {
  const up = new Set(rooms(s)[s.gates.length].map((r) => r.path[0]))
  const pegs = Array.from(
    { length: s.rules },
    (_, i) => `<b class="peg${up.has(i) ? '' : ' is-out'}"></b>`,
  )
  return `<div class="crowd" aria-hidden="true">${pegs.join('')}</div>`
}

const signed = (v: number) => `${v < 0 ? '−' : '+'}${Math.abs(v).toFixed(2)}%`
const plain = (v: number) => `${v < 0 ? '−' : ''}${Math.abs(v).toFixed(2)}`

function resultsHtml(s: Study): string {
  return s.unseen.results
    .map(
      (r) =>
        `<li class="res${r.verdict === 'Out' ? ' res--out' : ''}"><p class="res__v">${signed(r.total)}</p><div><h3 class="sub">${r.plain}</h3><p class="res__k"><code>${r.rule}</code> <b class="tag">${r.verdict}</b></p></div><dl class="res__d"><div><dt>Worst fall</dt><dd>${signed(r.worst)}</dd></div><div><dt>Sharpe before</dt><dd>${plain(r.sharpeBefore)}</dd></div><div><dt>Sharpe here</dt><dd>${plain(r.sharpe)}</dd></div><div><dt>t here</dt><dd>${plain(r.t)}</dd></div></dl></li>`,
    )
    .join('\n')
}

const minutes = (t: string) => {
  const [h, m] = t.split(':').map(Number)
  return h * 60 + m
}

function tradeHtml(s: Study): string {
  const t = s.unseen.oneTrade
  const full = Math.max(t.trade, -t.rest)
  const bar = (v: number) => ((Math.abs(v) / full) * 100).toFixed(1)
  const from = minutes(t.pricesStop)
  const at =
    ((minutes(t.mustBeOut) - from) / (minutes(t.pricesReturn) - from)) * 100
  return `<div class="split">
<div class="split__r split__r--one"><i style="width:${bar(t.trade)}%" aria-hidden="true"></i><p><b>${signed(t.trade)}</b> one trade</p></div>
<div class="split__r"><i style="width:${bar(t.rest)}%" aria-hidden="true"></i><p><b>${signed(t.rest)}</b> everything else, together</p></div>
</div>
<div class="gap" style="--at:${at.toFixed(1)}%">
<p class="gap__h">${t.day}, New York time</p>
<div class="gap__l" aria-hidden="true"><i></i></div>
<ul><li><b>${t.pricesStop}</b> prices stop</li><li><b>${t.mustBeOut}</b> a real account must be out by about now</li><li><b>${t.pricesReturn}</b> prices return, the test sells</li></ul>
</div>`
}

function payoutHtml(s: Study): string {
  return s.payout
    .map(
      (p) =>
        `<li class="test"><p class="test__n"><b>${p.passed}</b> of ${p.cases}</p><div class="test__t"><h3 class="sub">${p.name}</h3><p>${p.within}</p></div><div class="slots" aria-hidden="true">${'<i></i>'.repeat(p.cases)}</div></li>`,
    )
    .join('\n')
}

export function withHall(html: string, s: Study): string {
  const blocks: [string, string][] = [
    ['crowd', crowdHtml(s)],
    ['hall', hallHtml(s)],
    ['results', resultsHtml(s)],
    ['trade', tradeHtml(s)],
    ['payout', payoutHtml(s)],
  ]
  return blocks.reduce((page, [name, body]) => swap(page, name, body), html)
}

if (process.argv[1]?.endsWith('prop-firm-hall.ts')) {
  const page = join(process.cwd(), 'prototype/prop-firm-research.html')
  const data = JSON.parse(
    readFileSync(
      join(process.cwd(), 'src/content/studies/prop-firm-research.json'),
      'utf8',
    ),
  )
  writeFileSync(page, withHall(readFileSync(page, 'utf8'), data))
}
