import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test } from 'vitest'
import study from '../src/content/studies/crypto-momentum.json'
import rebalance from '../src/content/studies/crypto-momentum-source/rebalance.json'
import { diffLines, longDate, withBoard } from './crypto-board'

const root = process.cwd()
const read = (file: string) =>
  readFileSync(join(root, file), 'utf8').replaceAll('\r\n', '\n')
const page = read('prototype/crypto-momentum.html')
const run = read('src/content/studies/crypto-momentum-source/RUN.md')
const mdx = read('src/content/work/crypto-momentum.mdx')
const portfolio = read(
  'src/content/studies/crypto-momentum-source/portfolio.txt',
)
const text = page.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ')

test('the crypto page holds the figures of its two JSON files', () => {
  expect(withBoard(page, rebalance, study, run)).toBe(page)
})

test('a changed figure in the JSON changes the page', () => {
  const other = { ...rebalance, averageRankingDayOldBasket: -0.5 }
  expect(withBoard(page, other, study, run)).not.toBe(page)
})

test('a missing marker, key, table or row stops the build', () => {
  expect(() =>
    withBoard(page.replace('<!--range-->', ''), rebalance, study, run),
  ).toThrow(/range markers missing/)
  const noCount = { ...rebalance, rebalances: undefined }
  expect(() => withBoard(page, noCount as never, study, run)).toThrow(
    /rebalances/,
  )
  const noChecks = {
    ...study,
    tables: study.tables.filter((t) => !t.caption.startsWith('Robustness')),
  }
  expect(() => withBoard(page, rebalance, noChecks, run)).toThrow(/Robustness/)
  expect(() => withBoard(page, rebalance, study, 'no diff here')).toThrow(
    /RUN.md/,
  )
})

test('the facts typed into the prose are the facts of the data', () => {
  const portfolioDays = Number(portfolio.match(/TEST[^\n]*days=\s*(\d+)/)?.[1])
  expect(portfolioDays).toBe(965)
  expect([...text.matchAll(/(\d+) coins/g)].map((m) => Number(m[1]))).toEqual(
    expect.arrayContaining([rebalance.coins.length]),
  )
  for (const m of text.matchAll(/(\d+) coins\b/g))
    expect(Number(m[1])).toBe(rebalance.coins.length)
  for (const m of text.matchAll(/(\d+) ranking days/g))
    expect(Number(m[1])).toBe(rebalance.rebalances)
  expect(text).toContain(longDate(rebalance.rankingDay))
  for (const m of text.matchAll(
    /\d+ (?:January|February|March|April|May|June|July|August|September|October|November|December) \d{4}/g,
  ))
    expect(m[0]).toBe(longDate(rebalance.rankingDay))
  const years = `${rebalance.firstRebalance.slice(0, 4)} to ${rebalance.lastRebalance.slice(0, 4)}`
  expect(text).toContain(years)
  expect(study.run).toContain(`test ${years}`)
  expect(rebalance.coins).toHaveLength(29)
  expect(rebalance.rankingDay).toBe('2026-08-17')
})

test('one day accounts for the whole gap between the two yearly returns', () => {
  const [, first, fixed] = study.tables[0].rows[0]
  const gap = Number.parseFloat(first) - Number.parseFloat(fixed)
  const swap =
    (((rebalance.averageRankingDayNewBasket -
      rebalance.averageRankingDayOldBasket) *
      rebalance.rebalances) /
      Number(portfolio.match(/TEST[^\n]*days=\s*(\d+)/)?.[1])) *
    365
  expect(gap).toBeCloseTo(53.6, 5)
  expect(Math.abs(swap - gap)).toBeLessThan(0.5)
  expect(text).toContain(
    'That one day accounts for the whole gap between the two yearly returns',
  )
})

test('the scene 4 figures on the page are the two averages of the data', () => {
  const fresh = `+${rebalance.averageRankingDayNewBasket.toFixed(2)}%`
  const old = `−${Math.abs(rebalance.averageRankingDayOldBasket).toFixed(2)}%`
  expect(
    new Set([...page.matchAll(/class="fig__n">([^<]+)</g)].map((m) => m[1])),
  ).toEqual(new Set([fresh, old]))
})

test('the code line is the one in RUN.md and the old basket has no coin named', () => {
  expect(diffLines(run)).toEqual(['w=tgt[s]', 'w=Wp[s]'])
  expect(page).toContain('<del>w=tgt[s]</del>')
  const lanes = page.match(
    /<div class="lanes lanes--(?:before|old|early)">[\s\S]*?<\/div>/g,
  )!
  for (const { coin } of rebalance.coins)
    for (const lane of lanes) expect(lane).not.toContain(`>${coin}<`)
})

test('every link of the MDX is on the page and only one points at the faulty commit', () => {
  const links = [...mdx.matchAll(/\]\((https:[^)]+)\)/g)].map((m) => m[1])
  expect(links).toHaveLength(6)
  const hrefs = [...page.matchAll(/href="(https:[^"]+)"/g)].map((m) => m[1])
  for (const link of links) expect(hrefs).toContain(link)
  expect(hrefs).toContain('https://github.com/Ju5t-V/momorider-indicator')
  expect(hrefs.filter((h) => h.includes('b4ab58e'))).toEqual([
    links.find((l) => l.includes('b4ab58e')),
  ])
  expect(links.filter((l) => l.includes('b4ab58e'))).toHaveLength(1)
})

test('the page says the corrected scripts are linked and where the faulty ones are', () => {
  expect(text).toContain(
    'The backtest scripts linked on this page are the corrected ones.',
  )
  expect(text).not.toContain('pinned to the version that has the fault')
})
