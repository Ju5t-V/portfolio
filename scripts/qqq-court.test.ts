import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test } from 'vitest'
import study from '../src/content/studies/qqq-opening-range-breakout.json'
import {
  buildDays,
  checkDay,
  envelope,
  openingBars,
  withCourt,
} from './qqq-court'
import type { Day, Pt } from './qqq-court'

const root = process.cwd()
const page = readFileSync(
  join(root, 'prototype/qqq-opening-range-breakout.html'),
  'utf8',
).replaceAll('\r\n', '\n')
const js = readFileSync(join(root, 'prototype/js/qqq.js'), 'utf8')
const days = buildDays()

test('the QQQ page holds the figures of its JSON file', () => {
  expect(withCourt(page, study)).toBe(page)
})

test('every return figure in the JSON changes the page', () => {
  const at = study.tables.findIndex((t) => t.caption.startsWith('Against'))
  for (const row of [0, 1, 2, 3]) {
    const other = structuredClone(study)
    other.tables[at].rows[row][2] = '12.34%'
    expect(withCourt(page, other)).toContain('+12.34%')
  }
})

test('the split shows both sides of both periods on one scale', () => {
  const split = page.slice(
    page.indexOf('<!--split-->'),
    page.indexOf('<!--/split-->'),
  )
  const rows = study.tables.find((t) => t.caption.startsWith('Against'))!.rows
  expect(split.match(/<b>[+−][\d.]+%<\/b>/g)).toEqual(
    rows.flatMap((r) => [
      `<b>+${r[2]}</b>`,
      `<b>${r[4].replace('-', '−')}</b>`,
    ]),
  )
  expect(split.match(/--up:/g)).toHaveLength(1)
})

test('a missing marker, table or column, or a figure on the wrong side of zero, stops the build', () => {
  expect(() => withCourt(page.replace('<!--split-->', ''), study)).toThrow(
    /split markers missing/,
  )
  const without = { ...study, tables: study.tables.slice(0, 1) }
  expect(() => withCourt(page, without)).toThrow(/missing/)
  const losing = structuredClone(study)
  losing.tables.find((t) => t.caption.startsWith('Against'))!.rows[0][2] = '-5%'
  expect(() => withCourt(page, losing)).toThrow(/returns up/)
  const badYear = structuredClone(study)
  badYear.tables.find((t) => t.caption.startsWith('By year'))!.rows[0][4] =
    '-2.2'
  expect(() => withCourt(page, badYear)).toThrow(/below zero/)
})

test('no result figure is typed outside the printed parts or in the script', () => {
  const typed = page.replace(/<!--(\w+)-->[\s\S]*?<!--\/\1-->/g, '')
  expect(typed.replace(/<[^>]+>/g, ' ')).not.toMatch(/\d%|\d\.\d/)
  for (const row of study.tables.flatMap((t) => t.rows))
    for (const v of row.filter((c) => /\d[.,]\d/.test(c)))
      expect(js).not.toContain(v.replace(/[-%]/g, ''))
})

test('the three drawn days follow the rules and share one opening', () => {
  const opening = (d: Day) => d.path.filter(([x]) => x <= 240)
  for (const day of Object.values(days)) {
    expect(() => checkDay(day)).not.toThrow()
    expect(opening(day)).toEqual(opening(days.up))
  }
})

test('a drawn day that breaks a rule is refused', () => {
  const bend = (day: Day, x: number, y: number): Day => ({
    ...day,
    path: day.path.map((p): Pt => (p[0] === x ? [x, y] : p)),
  })
  expect(() => checkDay(bend(days.up, 600, 700))).toThrow(/survives its stop/)
  expect(() => checkDay(bend(days.down, 500, 300))).toThrow(/survives its stop/)
  expect(() => checkDay(bend(days.none, 600, 200))).toThrow(/without a trade/)
  expect(() => checkDay(bend(days.up, 280, 700))).toThrow(/without a trade/)
  expect(() => checkDay(bend(days.up, 100, 200))).toThrow(/make the range/)
  expect(() => checkDay({ ...days.down, exit: 700 })).toThrow(
    /away from its stop/,
  )
})

test('the drawn range only grows and ends on the high and the low', () => {
  const env = envelope(openingBars())
  expect(env).toHaveLength(30)
  env.slice(1).forEach((e, i) => {
    expect(e.hi).toBeLessThanOrEqual(env[i].hi)
    expect(e.lo).toBeGreaterThanOrEqual(env[i].lo)
  })
  expect(env[29]).toEqual({ hi: 0, lo: 1000 })
})
