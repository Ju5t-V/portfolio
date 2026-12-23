import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test } from 'vitest'
import study from '../src/content/studies/fibonacci-bos-indicator.json'
import { stateOf, withBoard, type Study } from './fib-board'

const read = (file: string) =>
  readFileSync(join(process.cwd(), file), 'utf8').replaceAll('\r\n', '\n')
const page = read('prototype/fibonacci-bos-indicator.html')
const mdx = read('src/content/work/fibonacci-bos-indicator.mdx')
const text = page.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ')
const change = (from: string, to: string): Study =>
  JSON.parse(JSON.stringify(study).replaceAll(from, to))

test('the page holds the figures of the JSON file', () => {
  expect(withBoard(page, study)).toBe(page)
})

test('a changed figure in the JSON changes the page', () => {
  expect(withBoard(page, change('-0.111 [', '-0.112 ['))).not.toBe(page)
})

test('a missing marker or table, or a figure off the axis, stops the build', () => {
  expect(() => withBoard(page.replace('<!--zones-->', ''), study)).toThrow(
    /zones markers missing/,
  )
  expect(() =>
    withBoard(page, { ...study, tables: study.tables.slice(1) }),
  ).toThrow(/v2.02 against v2.01/)
  expect(() => withBoard(page, change('+9.3]', '+19.3]'))).toThrow(
    /off the axis/,
  )
})

test('a zone range that leaves zero stops the build, because the page says none does', () => {
  expect(() => withBoard(page, change('+0.3 [-0.7,', '+0.3 [+0.1,'))).toThrow(
    /M1 zone range leaves zero/,
  )
})

test('each cell is shaded by its range and by the tick, never by its mean', () => {
  expect(stateOf('-0.111 [-0.157, -0.062] ✔', true)).toBe('lost')
  expect(stateOf('-0.137 [-0.211, -0.056]', true)).toBe('low')
  expect(stateOf('-0.211 [-0.384, -0.029]', false)).toBe('low')
  expect(stateOf('-0.089 [-0.230, +0.060]', true)).toBe('even')
  expect(() => stateOf('+0.2 [+0.1, +0.3]', true)).toThrow(/above zero/)
  const count = (state: string) =>
    page.split(`<label class="cell cell--${state}"`).length - 1
  expect([count('lost'), count('low'), count('even')]).toEqual([7, 5, 13])
})

test('there is one dot for every alert', () => {
  for (const [name, total] of [
    ['same', 2399],
    ['extra', 121],
  ] as const) {
    const svg = page.match(
      new RegExp(
        `field--${name}"[^>]*><path d="([^"]+)"`,
      ),
    )!
    const dots = [...svg[1].matchAll(/h(\d+)\.01/g)].reduce(
      (sum, m) => sum + Number(m[1]) + 1,
      0,
    )
    expect(dots).toBe(total)
  }
})

test('every sentence of the limits and of the test results is on the page', () => {
  const plain = (s: string) => s.replaceAll('’', "'").replace(/\s+/g, ' ')
  const body = mdx
    .slice(mdx.indexOf('## Problem'))
    .replace(/<PipelineDiagram[\s\S]*?\/>/, (d) =>
      [...d.matchAll(/^ {4}'(.+)',$/gm)].map((m) => `- ${m[1]}`).join('\n'),
    )
    .replace(/<StudyResults[^>]*\/>/, '')
    .replace(/\*\*/g, '')
  const lines = body
    .split('\n')
    .filter((l) => l && !l.startsWith('#'))
    .flatMap((l) => l.replace(/^- /, '').split(/(?<=\.) (?=[A-Zv])/))
    .map((l) => plain(l).replace(/\.$/, ''))
  const missing = lines.filter((l) => !plain(text).includes(l))
  expect(missing).toEqual([])
})

test('the page never says more than the tests did', () => {
  expect(text).toContain('The tests showed no edge.')
  expect(text).not.toMatch(/has no edge/i)
  for (const m of text.matchAll(/every [\w ]*range includes zero/gi))
    expect(m[0].toLowerCase()).toBe('every zone range includes zero')
  expect(text).toContain('523 - MDC v1.12, which I did not write')
})
