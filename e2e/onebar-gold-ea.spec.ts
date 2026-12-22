import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { groupDigits, money } from '../src/components/work/backtest-format'
import onebar from '../src/content/studies/onebar-gold-ea.json'
import {
  lowContrast,
  readPixels,
  sameEverywhere,
  worstChange,
} from './read-pixels'
import { setTextSize } from './read-scenes'

test.describe.configure({ mode: 'parallel' })

const URL = process.env.OB_URL ?? '/work/onebar-gold-ea'
const mdx = readFileSync('src/content/work/onebar-gold-ea.mdx', 'utf8')
const steps = [...mdx.matchAll(/^\s+'([^']+)',$/gm)].map((m) => m[1])
const PHONES = [
  [360, 640],
  [375, 667],
  [390, 664],
  [393, 659],
  [412, 730],
  [390, 844],
  [430, 932],
] as const

const settle = (page: Page) =>
  page.evaluate(async () => {
    await document.fonts.ready
    for (let last = -1, same = 0; same < 4;) {
      await new Promise(requestAnimationFrame)
      same = scrollY === last ? same + 1 : 0
      last = scrollY
    }
  })

async function inHold(page: Page, selector: string, p: number) {
  await page.evaluate(
    ([s, at]) => {
      const hold = document.querySelector<HTMLElement>(s as string)!
      const run =
        hold.offsetHeight -
        hold.querySelector<HTMLElement>('.stage')!.offsetHeight
      scrollTo({
        top: hold.getBoundingClientRect().top + scrollY + run * (at as number),
        behavior: 'instant',
      })
    },
    [selector, p] as const,
  )
  await settle(page)
  if (selector === '[data-hold]')
    await page.waitForFunction(() => {
      const label = document
        .querySelector('[data-chart]')!
        .getAttribute('aria-label')!
      const text = document.querySelector('[data-readout]')!.textContent!
      return !label.includes('Now:') || label.includes(`Now: ${text}.`)
    })
}
const inDay = (page: Page, p: number) => inHold(page, '[data-hold]', p)
const inEscape = (page: Page, p: number) => inHold(page, '[data-escape]', p)

const middleOf = (page: Page, selector: string) =>
  page.evaluate((s) => {
    const r = document.querySelector(s)!.getBoundingClientRect()
    scrollTo({
      top: r.top + scrollY + r.height / 2 - innerHeight / 2,
      behavior: 'instant',
    })
  }, selector)

const candle = (page: Page) =>
  page.evaluate(() => {
    const q = (s: string) => document.querySelector<SVGElement>(s)!
    const num = (s: string, a: string) => Number(q(s).getAttribute(a))
    const seen = (s: string) => getComputedStyle(q(s)).visibility === 'visible'
    const floor = [
      ...q('[data-floor]')
        .getAttribute('d')!
        .matchAll(/V([\d.]+)/g),
    ].map((m) => Number(m[1]))
    const path = q('[data-price]')
      .getAttribute('d')!
      .slice(1)
      .split('L')
      .map((p) => p.split(' ').map(Number))
    return {
      bodyH: num('[data-body]', 'height'),
      px: path.at(-1)![1],
      pathX: path.at(-1)![0],
      stopY: floor.at(-2)!,
      stop: seen('[data-floor]') && floor.length > 2,
      floor: seen('[data-floor]'),
      order: seen('[data-line="order"]'),
      fill: seen('[data-mark="fill"]'),
      rungs: floor.length - 2,
      post: document.querySelector('[data-post]')!.getBoundingClientRect()
        .height,
      on: [...document.querySelectorAll('[data-steps] li')].findIndex((li) =>
        li.classList.contains('is-on'),
      ),
      todo: document.querySelectorAll('[data-steps] li.is-todo').length,
      readout: document.querySelector('[data-readout]')!.textContent!,
      label: document
        .querySelector('[data-chart]')!
        .getAttribute('aria-label')!,
    }
  })

const crossed = (page: Page, root: string, names: string, lines: string) =>
  page.evaluate(
    ([rootSel, nameSel, lineSel]) => {
      const root = document.querySelector(rootSel)!
      const seen = (el: Element) =>
        getComputedStyle(el).visibility === 'visible' &&
        el.getBoundingClientRect().width > 0
      const marks = [
        ...root.querySelectorAll<SVGGeometryElement>(lineSel),
      ].filter(seen)
      const boxes = [...root.querySelectorAll(nameSel)]
        .filter(seen)
        .map((n) => {
          const range = document.createRange()
          range.selectNodeContents(n)
          return {
            text: n.textContent!.trim(),
            rects: [...range.getClientRects()],
          }
        })
      const floor = [
        ...root.querySelectorAll<SVGPathElement>('[data-floor]'),
      ].find(seen)
      const out: string[] = []
      for (const mark of marks) {
        const m = mark.getScreenCTM()!
        const half = parseFloat(getComputedStyle(mark).strokeWidth) / 2 || 0
        const len = mark.getTotalLength()
        const n = Math.max(2, Math.ceil(len / 1.5))
        for (let i = 0; i <= n; i++) {
          const at = mark.getPointAtLength((len * i) / n)
          if (
            mark.matches('line, .ob-body') &&
            floor &&
            floor.isPointInFill(at)
          )
            continue
          const p = at.matrixTransform(m)
          for (const { text, rects } of boxes)
            if (
              rects.some(
                (r) =>
                  p.x > r.left - half &&
                  p.x < r.right + half &&
                  p.y > r.top + 2 - half &&
                  p.y < r.bottom - 2 + half,
              )
            )
              out.push(`${text} / ${mark.getAttribute('class')}`)
        }
      }
      return [...new Set(out)]
    },
    [root, names, lines] as const,
  )
const NAMES = '.nm, .readout, .steps li'
const DAY_LINES =
  '.ob-body, .ob-open, .ob-pdh, .ob-order, .ob-tp, .ob-sl, .ob-wick, .ob-floor, .ob-price, .ob-point'

test.describe('the rebuilt page', () => {
  test('has its title, canonical and JSON-LD, and one h1', async ({ page }) => {
    await page.goto(URL)
    await expect(page.locator('h1')).toHaveText('OneBarGold EA')
    await expect(page).toHaveTitle(/^OneBarGold EA — /)
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      'href',
      /\/work\/onebar-gold-ea$/,
    )
    const blocks = await page
      .locator('script[type="application/ld+json"]')
      .allTextContents()
    expect(blocks.map((b) => JSON.parse(b)['@type'])).toContain('CreativeWork')
  })

  test('leads on to crypto momentum and back to the work list', async ({
    page,
  }) => {
    await page.goto(URL)
    await expect(page.locator('.menu__row--next')).toHaveAttribute(
      'href',
      '/work/crypto-momentum',
    )
    await expect(
      page.getByRole('link', { name: /Selected work/ }),
    ).toHaveAttribute('href', '/#work')
    await page.locator('.menu__row--next').click()
    await expect(page).toHaveURL(/\/work\/crypto-momentum$/)
  })

  test('keeps every pinned repo link of the MDX and the repo link', async ({
    page,
  }) => {
    await page.goto(URL)
    const links = [...mdx.matchAll(/\]\((https:\/\/github\.com[^)]+)\)/g)].map(
      (m) => m[1],
    )
    expect(links.length).toBe(2)
    for (const href of links)
      await expect(page.locator(`a[href="${href}"]`)).toHaveCount(1)
    await expect(
      page.locator('a[href="https://github.com/Ju5t-V/mt5-expert-advisors"]'),
    ).toHaveCount(1)
  })

  test('lists the six steps of the MDX in order and names the run', async ({
    page,
  }) => {
    await page.goto(URL)
    expect(steps).toHaveLength(6)
    await expect(page.locator('[data-steps] li')).toHaveText(steps)
    await expect(page.locator('.run')).toHaveText(
      `OneBarGoldEA v1.21, long only, no trend filter, compiled defaults, ${onebar.symbol} ${onebar.timeframe}, ${onebar.from} to ${onebar.to}, MetaQuotes demo history`,
    )
  })

  test('shows the report figures from the data', async ({ page }) => {
    await page.goto(URL)
    const report = page.getByRole('region', { name: 'Strategy Tester report' })
    await expect(report).toContainText(onebar.quality)
    for (const key of [
      'Total Net Profit',
      'Profit Factor',
      'Total Trades',
      'Equity Drawdown Relative',
      'Equity Drawdown Maximal',
    ] as const)
      await expect(report.locator('.ob-tiles')).toContainText(
        groupDigits(onebar.figures[key]),
      )
    await expect(
      report
        .getByRole('table', { name: /^Results by year/ })
        .locator('tbody tr'),
    ).toHaveCount(onebar.years.length)
    await expect(page.locator('.ob-hold')).toContainText(
      onebar.figures['Maximal position holding time'],
    )
    await expect(page.locator('.ob-hold')).toContainText(
      onebar.figures['Average position holding time'],
    )
    await expect(
      page.getByRole('img', { name: /daily candle forming/ }),
    ).toBeVisible()
  })

  test('the title is painted before the candle opens around it, and the opening always finishes', async ({
    page,
  }) => {
    await page.addInitScript(() => {
      const w = window as unknown as { lcp: string[] }
      w.lcp = []
      new PerformanceObserver((list) => {
        for (const e of list.getEntries() as unknown as {
          element: Element | null
          startTime: number
        }[])
          w.lcp.push(e.element?.id ?? '')
      }).observe({ type: 'largest-contentful-paint', buffered: true })
    })
    await page.setViewportSize({ width: 1280, height: 800 })
    await page.goto(URL, { waitUntil: 'domcontentloaded' })
    const early = await page.locator('h1').evaluate((el) => ({
      opacity: getComputedStyle(el).opacity,
      shutter: getComputedStyle(el, '::before').animationName,
    }))
    expect(early).toEqual({ opacity: '1', shutter: 'ob-shutter' })
    await page.waitForTimeout(1800)
    const done = await page.locator('h1').evaluate((el) => ({
      color: getComputedStyle(el).color,
      shutters: ['::before', '::after'].map(
        (p) => getComputedStyle(el, p).transform,
      ),
      running: el.getAnimations({ subtree: true }).length,
      lcp: (window as unknown as { lcp: string[] }).lcp,
    }))
    expect(done.color).toBe('rgb(22, 15, 58)')
    expect(done.shutters).toEqual(Array(2).fill('matrix(1, 0, 0, 0, 0, 0)'))
    expect(done.running).toBe(0)
    expect(done.lcp[0]).toBe('hero-title')
  })

  test('makes the drawdown as large as the profit', async ({ page }) => {
    await page.goto(URL)
    const size = (s: string) =>
      page
        .locator(s)
        .first()
        .evaluate((el) => getComputedStyle(el).fontSize)
    expect(await size('.ob-tiles > div:nth-child(4) dd .nb')).toBe(
      await size('.ob-tiles > div:nth-child(1) dd .nb'),
    )
  })
})

test.describe('without scripts, with reduced motion and without 3D', () => {
  test('without scripts every scene reads in full and nothing is hidden', async ({
    browser,
  }) => {
    const plain = await browser.newContext({ javaScriptEnabled: false })
    const page = await plain.newPage()
    await page.goto(URL)
    for (const text of [
      'The plain version',
      'One trading day',
      'The one that got out',
      'Take it apart',
      'What was held out',
      'Rejected ideas',
    ])
      await expect(
        page.getByRole('heading', { name: text }).first(),
      ).toBeVisible()
    await expect(page.locator('.plate')).toHaveCount(6)
    for (const plate of await page.locator('.plates li p').all())
      await expect(plate).toBeVisible()
    await expect(page.locator('.ob-pick').first()).toBeHidden()
    for (const how of await page.locator('.how').all())
      await expect(how).toBeHidden()
    await expect(page.locator('.gauge')).toHaveCount(0)
    const c = await page.locator('[data-floor]').getAttribute('d')
    expect(c!.match(/V/g)!.length).toBeGreaterThan(6)
    for (const name of await page.locator('.nm, .tn').all())
      await expect(name).toBeVisible()
    const title = page.locator('h1')
    expect(
      await title.evaluate((el) => getComputedStyle(el).animationName),
    ).toBe('none')
    await expect(page.locator('.ob-years tbody tr')).toHaveCount(12)
    await plain.close()
  })

  test('with reduced motion nothing is held, hidden or still moving', async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.goto(URL)
    await expect(page.locator('[data-hold].is-held')).toHaveCount(0)
    await expect(page.locator('body.is-moving')).toHaveCount(0)
    await expect(page.locator('.open .how')).toBeHidden()
    await middleOf(page, '[data-plain]')
    const state = await page.evaluate(() => ({
      stamp: getComputedStyle(document.querySelector('[data-stamp]')!).opacity,
      gain: getComputedStyle(document.querySelector('[data-gain]')!).transform,
      candles: [...document.querySelectorAll('.ob-c')].map(
        (c) => getComputedStyle(c).transform,
      ),
      steps: document.querySelectorAll('[data-steps] li.is-todo').length,
    }))
    expect(state.stamp).toBe('1')
    expect(state.gain).toBe('none')
    expect(
      state.candles.every((t) => /^matrix\(1, 0, 0, 1, 0, 0\)$|none/.test(t)),
    ).toBe(true)
    expect(state.steps).toBe(0)
    const c = await candle(page)
    expect(c.rungs).toBeGreaterThan(5)
  })

  test('works in a browser with no 3D', async ({ playwright, baseURL }) => {
    const browser = await playwright.chromium.launch({
      args: ['--disable-3d-apis'],
    })
    const page = await browser.newPage({ baseURL })
    const errors: string[] = []
    page.on('pageerror', (e) => errors.push(e.message))
    await page.goto(URL)
    await settle(page)
    expect(
      await page.evaluate(() =>
        ['webgl', 'webgl2'].map((kind) =>
          document.createElement('canvas').getContext(kind),
        ),
      ),
      '3D is off',
    ).toEqual([null, null])
    await inDay(page, 0.8)
    expect((await candle(page)).stop).toBe(true)
    await inEscape(page, 1)
    await expect(page.locator('.tn--hit')).toBeVisible()
    await browser.close()
    expect(errors).toEqual([])
  })

  test('makes no data request: the figures are in the page', async ({
    page,
  }) => {
    const seen: string[] = []
    page.on('request', (r) => seen.push(r.url()))
    await page.goto(URL)
    await settle(page)
    await middleOf(page, '[data-candle-chart] .ob-plot')
    await page.waitForTimeout(300)
    expect(seen.filter((u) => /\.json(\?|$)/.test(u))).toEqual([])
  })
})

test.describe('scene 3: inside the candle', () => {
  for (const [width, height] of PHONES) {
    test(`is held at ${width}x${height} and nothing is cut off at any point of the climb`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height })
      await page.goto(URL)
      await settle(page)
      await expect(page.locator('[data-hold].is-held')).toHaveCount(1)
      for (let i = 0; i <= 100; i++) {
        await inDay(page, i / 100)
        const lost = await page.evaluate(() => {
          const out: string[] = []
          const edge = document
            .querySelector('.gauge')!
            .getBoundingClientRect().left
          const items = [
            ...document.querySelectorAll(
              '.chart, .ends span, .board .key span, [data-readout], [data-steps] li, .nm',
            ),
          ].filter((el) => getComputedStyle(el).visibility === 'visible')
          for (const el of items) {
            const r = el.getBoundingClientRect()
            const ok =
              r.top >= -1 &&
              r.bottom <= innerHeight + 1 &&
              r.left >= 0 &&
              r.right <= edge &&
              el.scrollWidth <= el.clientWidth + 1 &&
              [r.top + 2, r.bottom - 2].every((y) =>
                [r.left + 2, r.right - 2].every((x) =>
                  el.contains(document.elementFromPoint(x, y)),
                ),
              )
            if (!ok) out.push(el.textContent!.trim().slice(0, 24) || el.tagName)
          }
          const chart = document
            .querySelector('.chart')!
            .getBoundingClientRect()
          const board = document
            .querySelector('.board')!
            .getBoundingClientRect()
          if (board.height < innerHeight * 0.95)
            out.push(`the scene is only ${board.height}px tall`)
          if (chart.height < innerHeight * 0.45)
            out.push(`the drawing is only ${chart.height}px tall`)
          if (chart.width < innerWidth * 0.88)
            out.push(`the walls are only ${chart.width}px apart`)
          return out
        })
        expect(lost, `${width}x${height} at ${i}%`).toEqual([])
        expect(
          await crossed(page, '[data-hold]', NAMES, DAY_LINES),
          `names on lines or edges, ${width}x${height} at ${i}%`,
        ).toEqual([])
      }
    })
  }

  test('forms the candle around the reader as they climb, and unmakes it going back', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 })
    await page.goto(URL)
    await settle(page)
    const seen: Awaited<ReturnType<typeof candle>>[] = []
    for (const p of [0, 0.15, 0.3, 0.6, 0.75, 0.9, 1]) {
      await inDay(page, p)
      const c = await candle(page)
      expect(
        c.pathX,
        'the path has reached the same share of the width',
      ).toBeCloseTo(p * 1000, -1)
      seen.push(c)
    }
    const [open, , waiting, filled, trailing, late, done] = seen
    expect(open.bodyH).toBe(0)
    expect(open.post).toBeLessThan(1)
    expect(open.order).toBe(false)
    expect(open.on).toBe(0)
    expect(waiting.order).toBe(true)
    expect(waiting.fill).toBe(false)
    expect(waiting.floor).toBe(false)
    expect(filled.fill).toBe(true)
    expect(filled.floor).toBe(true)
    expect(filled.stop).toBe(false)
    expect(trailing.stop).toBe(true)
    expect(late.rungs).toBeGreaterThan(trailing.rungs)
    expect(done.rungs).toBeGreaterThanOrEqual(late.rungs)
    expect(done.post).toBeGreaterThan(300)
    expect(done.readout).toMatch(/Midnight/)
    expect(done.todo).toBe(0)
    expect(done.on).toBe(5)
    await inDay(page, 0.3)
    const again = await candle(page)
    expect(again.bodyH).toBe(seen[2].bodyH)
    expect(again.floor).toBe(false)
    await inDay(page, 0)
    expect((await candle(page)).bodyH).toBe(0)
  })

  test('the day it ends on is the day the page has without scripts', async ({
    page,
    browser,
  }) => {
    const parts =
      '[data-body], [data-wick], [data-line], [data-floor], [data-mark="fill"], [data-mark="close"]'
    const drawn = (p: Page) =>
      p.locator(parts).evaluateAll((els) =>
        els.map((el) =>
          ['x1', 'x2', 'y', 'y1', 'y2', 'height', 'd']
            .map((a) => el.getAttribute(a))
            .join(' ')
            .replace(/\.0(?!\d)/g, ''),
        ),
      )
    await page.goto(URL)
    await settle(page)
    await inDay(page, 1)
    const ctx = await browser.newContext({ javaScriptEnabled: false })
    const still = await ctx.newPage()
    await still.goto(URL)
    expect(await drawn(page)).toEqual(await drawn(still))
    await ctx.close()
  })

  test('fills the screen from wall to wall at every size, and the drawing is never missing', async ({
    page,
  }) => {
    for (const [width, height] of [
      [390, 664],
      [768, 1024],
      [1280, 800],
      [1920, 1080],
    ] as const) {
      await page.setViewportSize({ width, height })
      await page.goto(URL)
      await settle(page)
      for (let i = 0; i <= 10; i++) {
        await inDay(page, i / 10)
        const where = `${width} at ${i * 10}%`
        const box = await page.evaluate(() => {
          const r = document.querySelector('.board')!.getBoundingClientRect()
          return {
            wide: r.width / innerWidth,
            tall: r.height / innerHeight,
          }
        })
        expect(box.wide, where).toBeGreaterThan(0.88)
        expect(box.tall, where).toBeGreaterThan(0.95)
        await readPixels(page, 'frame')
        expect(
          await sameEverywhere(page, 'frame', '.chart', 6, 4),
          `share of the drawing with nothing on it, ${where}`,
        ).toBeLessThanOrEqual(i === 0 ? 0.85 : i < 3 ? 0.7 : i < 7 ? 0.45 : 0.25)
      }
    }
  })

  for (const [width, height] of [
    [390, 664],
    [768, 1024],
    [1280, 720],
    [1920, 1080],
  ] as const)
    for (const [scene, selector] of [
      ['3', '[data-hold]'],
      ['4', '[data-escape]'],
    ] as const)
      test(`rocking the scroll anywhere in scene ${scene} never flips a quarter of the view at ${width}x${height}`, async ({
        page,
      }) => {
        test.setTimeout(120_000)
        await page.setViewportSize({ width, height })
        await page.goto(URL)
        await settle(page)
        await page.addStyleTag({
          content: '.say { visibility: hidden }',
        })
        const at = async (p: number, px: number, name: string) => {
          await inHold(page, selector, p)
          await page.evaluate(
            (by) => scrollBy({ top: by, behavior: 'instant' }),
            px,
          )
          await settle(page)
          await readPixels(page, name)
        }
        const turns = [
          ...Array.from({ length: 99 }, (_, i) => (i + 1) / 100),
          ...(scene === '3' ? [0.542, 0.545, 0.955, 0.985] : []),
        ]
        let worst = { share: 0, p: 0 }
        for (const p of turns) {
          await at(p, -15, 'before')
          await at(p, 15, 'after')
          const share = await worstChange(page, 'before', 'after')
          if (share > worst.share) worst = { share, p }
        }
        test.info().annotations.push({
          type: 'largest change per 30 px',
          description: `${(worst.share * 100).toFixed(1)}% of a 341x256 window at ${(worst.p * 100).toFixed(1)}%`,
        })
        expect(
          worst.share,
          `share of a 341x256 window that changes, at ${worst.p}`,
        ).toBeLessThan(0.25)

        await at(worst.p, -15, 'before')
        for (let i = 0; i < 12; i++) {
          await page.evaluate(
            (by) => scrollBy({ top: by, behavior: 'instant' }),
            i % 2 ? -30 : 30,
          )
          await page.waitForTimeout(80)
        }
        await readPixels(page, 'after')
        expect(
          await worstChange(page, 'before', 'after'),
          'rocking leaves nothing running or changed behind',
        ).toBe(0)
      })

  for (const [width, height] of [
    [390, 664],
    [1280, 720],
  ] as const)
    test(`rocking around a step changes the big words at most twice a second, and they end up right, at ${width}x${height}`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height })
      await page.goto(URL)
      await settle(page)
      for (const p of [0.2, 0.24, 0.542, 0.69, 0.95, 0.99]) {
        await inDay(page, p)
        const { gaps, flips, agree } = await page.evaluate(async () => {
          const say = document.querySelector('.say')!
          const times: number[] = []
          const seen = new MutationObserver(() => times.push(performance.now()))
          seen.observe(say, {
            subtree: true,
            childList: true,
            characterData: true,
            attributes: true,
            attributeFilter: ['class'],
          })
          const start = scrollY
          let flips = 0
          for (const t0 = performance.now(); performance.now() - t0 < 2200;) {
            scrollTo({
              top: start + (flips++ % 2 ? -15 : 15),
              behavior: 'instant',
            })
            await new Promise((done) => setTimeout(done, 90))
          }
          await new Promise((done) => setTimeout(done, 600))
          seen.disconnect()
          const label = document
            .querySelector('[data-chart]')!
            .getAttribute('aria-label')!
          return {
            gaps: times.slice(1).map((t, i) => t - times[i]),
            flips,
            agree: label.includes(
              `Now: ${document.querySelector('[data-readout]')!.textContent}.`,
            ),
          }
        })
        expect(flips).toBeGreaterThan(12)
        expect(Math.min(Infinity, ...gaps), `at ${p}`).toBeGreaterThan(450)
        expect(agree, `at ${p}`).toBe(true)
      }
    })

  for (const [width, height] of [
    [768, 1024],
    [1280, 720],
    [1280, 800],
    [1920, 1080],
  ] as const)
    test(`no name touches a line or the candle's edge at any step of the climb at ${width}x${height}`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height })
      await page.goto(URL)
      await settle(page)
      await expect(page.locator('[data-hold].is-held')).toHaveCount(1)
      for (let i = 0; i <= 100; i++) {
        await inDay(page, i / 100)
        expect(
          await crossed(page, '[data-hold]', NAMES, DAY_LINES),
          `${i}%`,
        ).toEqual([])
      }
    })

  test('the stop only ever climbs and price never touches it', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 })
    await page.goto(URL)
    await settle(page)
    let before = Infinity
    for (let i = 0; i <= 40; i++) {
      await inDay(page, i / 40)
      const c = await candle(page)
      if (c.stop) {
        expect(c.stopY, `step ${i}`).toBeLessThanOrEqual(before)
        before = c.stopY
        if (i / 40 < 0.95) expect(c.px, `price at ${i}`).toBeLessThan(c.stopY)
      }
    }
    expect(before).toBeLessThan(Infinity)
  })

  test('the steps, the readout and the drawing always agree', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 })
    await page.goto(URL)
    await settle(page)
    for (let i = 0; i <= 20; i++) {
      await inDay(page, i / 20)
      const c = await candle(page)
      const text = c.readout
      expect(c.label).toContain(text)
      if (c.fill && !c.stop) expect(text).toMatch(/filled/)
      if (c.stop && i / 20 < 0.95) expect(text).toMatch(/trails/)
      if (!c.order) expect(text).toMatch(/opens/)
      expect(c.on).toBeGreaterThanOrEqual(0)
      const pairs = await page.evaluate(() =>
        ['order', 'tp', 'sl', 'fill', 'close'].map((key) =>
          [
            `.nm[data-name="${key}"]`,
            `[data-line="${key}"], [data-mark="${key}"]`,
          ].map((s) => getComputedStyle(document.querySelector(s)!).visibility),
        ),
      )
      for (const [name, mark] of pairs) expect(name).toBe(mark)
    }
  })

  test('every line carries its name where it is drawn, the price is in the key, and the drawing says it is an illustration', async ({
    page,
  }) => {
    await page.goto(URL)
    const chart = page.locator('[data-chart]')
    await expect(chart).toHaveAttribute('aria-label', /invented, with no scale/)
    await expect(chart.locator('.nm')).toHaveText([
      'The open',
      'Wick',
      "Previous day's high",
      'Buy stop',
      'Target',
      'Stop loss',
      'Filled',
      'Trailing stop, up only',
      'Trade closed',
    ])
    expect((await chart.innerText()).match(/\d/)).toBeNull()
    await expect(page.locator('.board .key')).toHaveText(
      'PriceIllustration, no scale',
    )
  })

  test('a change of height alone does not move the reader', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 700 })
    await page.goto(URL)
    await settle(page)
    await inDay(page, 0.5)
    const before = await candle(page)
    await page.setViewportSize({ width: 390, height: 640 })
    await settle(page)
    const after = await candle(page)
    expect(after.bodyH).toBe(before.bodyH)
    expect(after.on).toBe(before.on)
    await expect(page.locator('[data-hold].is-held')).toHaveCount(1)
  })

  test('a change of width keeps the reader in the scene', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 })
    await page.goto(URL)
    await settle(page)
    for (const id of ['#s3', '#s4', '#s5']) {
      await page.setViewportSize({ width: 1280, height: 800 })
      await page.waitForTimeout(300)
      await middleOf(page, id)
      await settle(page)
      await page.setViewportSize({ width: 390, height: 800 })
      await page.waitForTimeout(300)
      await settle(page)
      const at = await page.evaluate((s) => {
        const r = document.querySelector(s)!.getBoundingClientRect()
        return r.top < innerHeight / 2 && r.bottom > innerHeight / 2
      }, id)
      expect(at, id).toBe(true)
    }
  })

  test('a screen too short for the stage shows the finished drawing, not a cut one', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 300 })
    await page.goto(URL)
    await settle(page)
    await expect(page.locator('.is-held')).toHaveCount(0)
    const c = await candle(page)
    expect(c.todo).toBe(0)
    expect(c.rungs).toBeGreaterThan(5)
    expect(c.readout).toMatch(/price path invented/)
  })

  test('the scroll hint shows only while the scene is held', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 })
    await page.goto(URL)
    await settle(page)
    await expect(page.locator('.how--hold')).toBeVisible()
    await expect(page.locator('.open .how')).toBeVisible()
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.waitForTimeout(200)
    await expect(page.locator('.how--hold')).toBeHidden()
    await expect(page.locator('.open .how')).toBeHidden()
  })
})

test.describe('scenes 2, 4 and 5', () => {
  test('the plain candle is drawn, eaten by the spread, and stamped rejected', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 })
    await page.goto(URL)
    await settle(page)
    await middleOf(page, '[data-plain]')
    await page.waitForTimeout(3600)
    const s = await page.evaluate(() => ({
      stamp: getComputedStyle(document.querySelector('[data-stamp]')!).opacity,
      slab: document.querySelector('[data-slab]')!.getBoundingClientRect()
        .height,
      body: document.querySelector('.pc__body')!.clientHeight,
    }))
    expect(s.stamp).toBe('1')
    expect(s.slab * 2).toBeGreaterThanOrEqual(s.body - 5)
    await expect(page.locator('[data-stamp]')).toHaveText('Rejected')
  })

  test('only the trade line crosses a wall, and it ends at the stop loss in the next candle', async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.goto(URL)
    const geometry = await page.evaluate(() => {
      const svg = document.querySelector('[data-out] svg')!
      const boxes = [...svg.querySelectorAll<SVGPathElement>('.wall')].map(
        (w) => w.getBBox(),
      )
      const inside = (b: DOMRect, box: DOMRect) =>
        b.x >= box.x - 0.5 && b.x + b.width <= box.x + box.width + 0.5
      const crossing = [...svg.children]
        .filter((el): el is SVGGraphicsElement => 'getBBox' in el)
        .filter((el) => !el.matches('.wall, [data-shards]'))
        .filter((el) => !boxes.some((w) => inside(el.getBBox(), w)))
        .map((el) => el.getAttribute('class'))
      const end = svg
        .querySelector('[data-trade]')!
        .getAttribute('d')!
        .split('L')
        .at(-1)!
        .split(' ')
        .map(Number)
      const stops = [...svg.querySelectorAll<SVGPathElement>('.tsl')].map(
        (s) => s.getBBox().y,
      )
      return { crossing, walls: boxes.map((b) => b.x), end, stops }
    })
    expect(geometry.walls).toHaveLength(2)
    expect(geometry.crossing).toEqual(['trade'])
    expect(geometry.stops).toEqual([760, 760])
    expect(geometry.end[1]).toBe(760)
    expect(geometry.end[0]).toBeGreaterThan(geometry.walls[1])
  })

  const LINES = '.trade, .tsl, .tw'
  for (const [width, height] of [...PHONES, [1280, 800] as const])
    test(`the escape is held at ${width}x${height}: nothing cut off, no name on a line, the wall breaks as the trade meets it`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height })
      await page.goto(URL)
      await settle(page)
      await expect(page.locator('[data-escape].is-held')).toHaveCount(1)
      let reach = 0
      for (let i = 0; i <= 20; i++) {
        await inEscape(page, i / 20)
        const s = await page.evaluate(() => {
          const wall = document
            .querySelector('.two .wall')!
            .getBoundingClientRect().right
          const gauge = document
            .querySelector('.gauge')!
            .getBoundingClientRect().left
          const cut = [
            ...document.querySelectorAll(
              '#out-title, .out__head .lead, .two, .tn, [data-out] .tagline',
            ),
          ]
            .filter((el) => getComputedStyle(el).visibility === 'visible')
            .filter((el) => {
              const r = el.getBoundingClientRect()
              return (
                r.top < -1 ||
                r.bottom > innerHeight + 1 ||
                (!el.matches('.two, .tagline, #out-title') &&
                  (r.left < 0 || r.right > gauge))
              )
            })
            .map((el) => el.textContent!.trim().slice(0, 24))
          return {
            cut,
            tip: document.querySelector('[data-trade]')!.getBoundingClientRect()
              .right,
            wall,
            broken: [
              ...document.querySelectorAll<SVGElement>('[data-at="455"]'),
            ].map((el) => Number(el.style.getPropertyValue('--q'))),
            tall:
              document.querySelector('.two')!.getBoundingClientRect().height /
              innerHeight,
            hit: getComputedStyle(document.querySelector('[data-hit]')!)
              .visibility,
          }
        })
        expect(s.cut, `${i * 5}%`).toEqual([])
        expect(s.tall).toBeGreaterThan(0.45)
        expect(s.tip).toBeGreaterThanOrEqual(reach)
        reach = s.tip
        if (s.tip < s.wall - 24)
          expect(
            s.broken.every((q) => q === 0),
            `${i * 5}%`,
          ).toBe(true)
        if (s.tip > s.wall + 60)
          expect(
            s.broken.every((q) => q > 0),
            `${i * 5}%`,
          ).toBe(true)
        expect(s.hit).toBe(i / 20 >= 0.86 ? 'visible' : 'hidden')
        expect(
          await crossed(page, '[data-out]', '.tn', LINES),
          `names on lines at ${i * 5}%`,
        ).toEqual([])
      }
    })

  test('the hold bars are the hold times of the data, against one 24-hour candle', async ({
    page,
  }) => {
    await page.goto(URL)
    const drawn = await page
      .locator('.ob-hold > div')
      .evaluateAll((els) =>
        els.map((el) =>
          Number((el as HTMLElement).style.getPropertyValue('--h')),
        ),
      )
    const hours = (key: keyof typeof onebar.figures) => {
      const [h, m, s] = String(onebar.figures[key]).split(':').map(Number)
      return h + m / 60 + s / 3600
    }
    expect(drawn[0]).toBeCloseTo(hours('Maximal position holding time'), 1)
    expect(drawn[1]).toBeCloseTo(hours('Average position holding time'), 1)
    expect(drawn[0]).toBeGreaterThan(24)
    await expect(page.locator('.ob-day')).toContainText('24 hours')
  })

  test('nothing in the candle drawing leaves the walls', async ({ page }) => {
    await page.goto(URL)
    const out = await page.evaluate(() =>
      [...document.querySelectorAll<SVGGraphicsElement>('[data-chart] svg > *')]
        .filter((el) => {
          const b = el.getBBox()
          return b.x < -0.5 || b.x + b.width > 1000.5 || b.y < 0
        })
        .map((el) => el.getAttribute('class')),
    )
    expect(out).toEqual([])
  })

  test('the six parts are one solid candle that pulls apart as it arrives', async ({
    page,
  }) => {
    for (const [width, height] of [
      [390, 664],
      [1280, 800],
    ] as const) {
      await page.setViewportSize({ width, height })
      await page.goto(URL)
      await settle(page)
      const gaps = () =>
        page.locator('.plate').evaluateAll((els) => {
          const r = els.map((el) => el.getBoundingClientRect())
          return r.slice(1).map((b, i) => Math.round(b.top - r[i].bottom))
        })
      expect(Math.max(...(await gaps()).map(Math.abs))).toBeLessThanOrEqual(1)
      await page.evaluate(() =>
        scrollTo({
          top:
            document.querySelector('[data-plates]')!.getBoundingClientRect()
              .top + scrollY,
          behavior: 'instant',
        }),
      )
      await settle(page)
      expect(Math.min(...(await gaps()))).toBeGreaterThanOrEqual(12)
      const apart = await page.locator('.plate').evaluateAll((els) =>
        els.map((el) => {
          const p = el
            .parentElement!.querySelector('p')!
            .getBoundingClientRect()
          const b = el.getBoundingClientRect()
          return Math.max(b.left - p.right, p.left - b.right) >= 8
        }),
      )
      expect(apart.every(Boolean)).toBe(true)
    }
  })

  test('the ablation parts are taken out and put back by mouse and keyboard', async ({
    page,
  }) => {
    await page.goto(URL)
    await settle(page)
    const plates = page.locator('.plate')
    await expect(plates).toHaveCount(6)
    await expect(page.locator('.how--tap')).toBeVisible()
    await plates.first().click()
    await expect(plates.first()).toHaveAttribute('aria-pressed', 'true')
    await plates.nth(1).focus()
    await page.keyboard.press('Enter')
    await expect(plates.nth(1)).toHaveAttribute('aria-pressed', 'true')
    await page.keyboard.press('Space')
    await expect(plates.nth(1)).toHaveAttribute('aria-pressed', 'false')
    await plates.first().click()
    await expect(plates.first()).toHaveAttribute('aria-pressed', 'false')
  })

  test('says what the MDX says about the ablations and flags the ones it is silent on', async ({
    page,
  }) => {
    await page.goto(URL)
    const items = page.locator('.plates li')
    await expect(items.nth(0)).toContainText('Shorts were dead weight')
    await expect(items.nth(1)).toContainText(
      'switching off the trailing stop turned the same entries into a loss',
    )
    await expect(items.nth(5)).toContainText(
      'In the v1.21 run, where the close was on: The trade that got out',
    )
    for (const i of [2, 3, 4, 5])
      await expect(items.nth(i)).toContainText('No result is published')
  })
})

test.describe('scenes 6 and 7: twelve candles', () => {
  test('draws one candle for each year of the data, rising or falling as the data says', async ({
    page,
  }) => {
    await page.goto(URL)
    const rects = page.locator('[data-candle-chart] .ob-c')
    await expect(rects).toHaveCount(onebar.years.length)
    const cls = await rects.evaluateAll((els) =>
      els.map((e) => e.getAttribute('class')!.includes('dn')),
    )
    expect(cls).toEqual(onebar.years.map((r) => r.net < 0))
    expect(cls.filter(Boolean)).toHaveLength(2)
    await expect(page.locator('.ob-years tr.is-loss th')).toHaveText([
      /2019/,
      /2020/,
    ])
  })

  test('a year is picked by mouse, touch and keyboard and read out from the data', async ({
    browser,
  }) => {
    const ctx = await browser.newContext({
      viewport: { width: 390, height: 844 },
      hasTouch: true,
    })
    const page = await ctx.newPage()
    await page.goto(URL)
    await settle(page)
    await middleOf(page, '[data-candle-chart] .ob-plot')
    const picks = page.locator('.ob-pick')
    await expect(picks).toHaveCount(12)
    const read = page.locator('[data-candle-chart] [data-read]')
    await expect(read).toContainText('Pick a year')
    await picks.nth(4).tap()
    const y = onebar.years[4]
    await expect(read).toContainText('2019')
    await expect(read).toContainText('falling')
    await expect(read).toContainText(money(y.end, onebar.currency))
    await expect(picks.nth(4)).toHaveAttribute('aria-pressed', 'true')
    await picks.nth(4).focus()
    await page.keyboard.press('ArrowRight')
    await expect(read).toContainText('2020')
    await page.keyboard.press('End')
    await expect(read).toContainText('2026')
    await expect(read).toContainText('rising')
    await expect(read).toContainText(
      money(onebar.years.at(-1)!.end, onebar.currency),
    )
    await page.keyboard.press('Home')
    await expect(read).toContainText('2015')
    await picks.nth(0).click()
    await expect(read).toContainText('Pick a year')
    await ctx.close()
  })

  test('the picked year is whole and the other candles are dimmed', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 })
    await page.goto(URL)
    await settle(page)
    await middleOf(page, '[data-candle-chart] .ob-plot')
    await page.locator('.ob-pick').nth(7).click()
    const state = await page.evaluate(() => {
      const rects = [...document.querySelectorAll('[data-candle-chart] .ob-c')]
      return {
        dim: rects.filter((r) => r.classList.contains('is-dim')).length,
        scale: getComputedStyle(rects[7]).transform,
      }
    })
    expect(state.dim).toBe(11)
    expect(state.scale).toMatch(/^matrix\(1, 0, 0, 1, 0, 0\)$|none/)
  })

  test('splits the years that were held out from the years used to develop the EA', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 })
    await page.goto(URL)
    await settle(page)
    await middleOf(page, '.ob-split .ob-plot')
    await page.waitForTimeout(400)
    await expect(page.locator('.ob-groups')).toContainText(
      'Held out · 2015 to 2019',
    )
    await expect(page.locator('.ob-groups')).toContainText(
      'Used to develop · 2020 to 2026',
    )
    const split = await page.evaluate(() => {
      const plot = document
        .querySelector('.ob-split .ob-plot')!
        .getBoundingClientRect()
      const cut = document.querySelector('[data-cut]')!.getBoundingClientRect()
      const rects = [...document.querySelectorAll('.ob-split .ob-c')].map((r) =>
        r.getBoundingClientRect(),
      )
      return {
        cut: (cut.left - plot.left) / plot.width,
        left: rects[4].right,
        right: rects[5].left,
        cutX: cut.left,
      }
    })
    expect(split.cut).toBeCloseTo(5 / 12, 1)
    expect(split.cutX).toBeGreaterThan(split.left)
    expect(split.cutX).toBeLessThan(split.right)
    await expect(page.locator('.ob-split figcaption')).toContainText(
      'most of this report is in-sample',
    )
  })

  test('enlarges the two falling years on their own named scale, from the data', async ({
    page,
  }) => {
    for (const [width, height] of [
      [390, 664],
      [1280, 800],
    ] as const) {
      await page.setViewportSize({ width, height })
      await page.goto(URL)
      await settle(page)
      await middleOf(page, '.ob-zoom')
      const zoom = page.locator('.ob-zoom')
      await expect(zoom).toContainText('2019 and 2020, enlarged')
      await expect(zoom).toContainText('Own scale: 18K to 23K, not from zero')
      await expect(zoom.locator('.ob-fall')).toHaveText([
        'Falling, -135.49',
        'Falling, -1,931.45',
      ])
      const drawn = await zoom.locator('.ob-plot').evaluate((plot) => {
        const box = plot.querySelector('svg')!.getBoundingClientRect()
        const line = plot.querySelector('.ob-week')!.getBoundingClientRect()
        return {
          line: line.top >= box.top - 2 && line.bottom <= box.bottom + 2,
          years: [...plot.querySelectorAll<SVGRectElement>('.ob-z')].map(
            (r) => ({
              top: Number(r.getAttribute('y')),
              bottom:
                Number(r.getAttribute('y')) + Number(r.getAttribute('height')),
              px: r.getBoundingClientRect().height,
            }),
          ),
        }
      })
      expect(drawn.line).toBe(true)
      const y = (v: number) => 400 - ((v - 18000) / 5000) * 400
      onebar.years.forEach((r, i) => {
        if (r.year !== 2019 && r.year !== 2020) return
        const d = drawn.years[r.year - 2019]
        expect(d.top).toBeCloseTo(y(onebar.years[i - 1].end), 0)
        expect(d.bottom).toBeCloseTo(y(r.end), 0)
        expect(d.px).toBeGreaterThanOrEqual(6)
      })
    }
  })

  for (const [width, height] of [
    ...PHONES,
    [320, 568] as const,
    [844, 390] as const,
    [1280, 720] as const,
  ])
    test(`the caveat and "in-sample" are in view wherever a profit, balance or year figure is, at ${width}x${height}`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height })
      await page.goto(URL)
      await settle(page)
      const swept = await page.evaluate(async () => {
        const seen = (el: Element) => {
          const b = el.getBoundingClientRect()
          return b.height > 0 && b.bottom > 0 && b.top < innerHeight
        }
        const figures = [
          ...document.querySelectorAll(
            '.ob-tiles dd .nb, .ob-plot, .ob-years, .ob-details[open], .ob-read:not([hidden])',
          ),
        ]
        const leaves = [
          ...document.querySelectorAll('.ob-bt *, .held *, .years *'),
        ].filter((el) => el.children.length === 0)
        const words = (re: RegExp) => {
          const of = leaves.filter((el) => re.test(el.textContent ?? ''))
          return () =>
            of.some((el) => {
              const b = el.getBoundingClientRect()
              return (
                b.height > 0 &&
                b.top >= -1 &&
                b.bottom <= innerHeight + 1 &&
                el.contains(
                  document.elementFromPoint(b.left + 4, b.top + b.height / 2),
                )
              )
            })
        }
        const promise = words(/not a promise of future results/)
        const sample = words(/in-sample/)
        const bad: number[] = []
        let checked = 0
        for (let y = 0; y < document.documentElement.scrollHeight; y += 20) {
          scrollTo({ top: y, behavior: 'instant' })
          await new Promise(requestAnimationFrame)
          if (!figures.some(seen)) continue
          checked++
          if (!promise() || !sample()) bad.push(y)
        }
        return { bad, checked }
      })
      expect(swept.checked).toBeGreaterThan(50)
      expect(swept.bad).toEqual([])
    })

  test('the report names weekly balance wherever the line is read, and says the candles have no wicks', async ({
    page,
  }) => {
    await page.goto(URL)
    await expect(page.locator('[data-candle-chart] figcaption')).toContainText(
      'weekly balance',
    )
    await expect(page.locator('[data-candle-chart] figcaption')).toContainText(
      'no wicks',
    )
    await expect(page.locator('[data-candle-chart] .key')).toContainText(
      'Weekly balance',
    )
    for (const figure of ['[data-candle-chart]', '.ob-zoom']) {
      await expect(page.locator(`${figure} .ob-week`)).toHaveCount(1)
      await expect(page.locator(`${figure} .key`)).toContainText(
        'Weekly balance',
      )
    }
  })

  test('focus never lands under the sticky caveat bar', async ({ page }) => {
    for (const [width, height] of [
      [390, 664],
      [1280, 800],
      [844, 390],
    ] as const) {
      await page.setViewportSize({ width, height })
      await page.goto(URL)
      await settle(page)
      const hidden = await page.evaluate(async () => {
        const bar = document.querySelector('.ob-caveat')!
        const out: string[] = []
        const items = [
          ...document.querySelectorAll<HTMLElement>(
            '.ob-bt a, .ob-bt summary, .ob-bt [tabindex="0"], .ob-pick, .ob-details a',
          ),
        ]
        for (const el of items) {
          if (el.hidden) continue
          el.focus()
          await new Promise(requestAnimationFrame)
          const b = bar.getBoundingClientRect()
          const r = el.getBoundingClientRect()
          const stuck = b.top <= 1 && b.bottom > 0
          const taller =
            el.matches('[role="region"]') && r.height > innerHeight - b.height
          if (
            taller
              ? r.bottom < b.bottom + 100
              : stuck && r.top < b.bottom - 1 && r.bottom > b.top
          )
            out.push(el.textContent!.trim().slice(0, 20) || el.className)
        }
        return out
      })
      expect(hidden, `${width}x${height}`).toEqual([])
    }
  })
})

test.describe('colour, layout and access', () => {
  for (const [width, height] of [
    [390, 664],
    [1280, 720],
  ] as const)
    test(`text is 4.5:1 and drawn lines are 3:1 against the pixels really around them at ${width}x${height}`, async ({
      page,
    }) => {
      test.setTimeout(120_000)
      await page.setViewportSize({ width, height })
      await page.goto(URL)
      await settle(page)
      const positions: [string, () => Promise<void>][] = [
        ...Array.from({ length: 21 }, (_, i) => i / 20).map(
          (p): [string, () => Promise<void>] => [
            `scene 3 at ${p}`,
            () => inDay(page, p),
          ],
        ),
        ...[0, 0.3, 0.5, 0.7, 1].map((p): [string, () => Promise<void>] => [
          `scene 4 at ${p}`,
          () => inEscape(page, p),
        ]),
        [
          'a picked year',
          async () => {
            await middleOf(page, '[data-candle-chart] .ob-plot')
            await page.locator('.ob-pick').nth(3).click()
          },
        ],
        ...[
          '#s1',
          '[data-plain]',
          '.ob-hold',
          '[data-plates]',
          '.ob-tiles',
          '.ob-zoom',
          '.ob-years',
          '.ob-split',
          '#s8',
          '.exit__prompt',
        ].map((s): [string, () => Promise<void>] => [
          s,
          () => middleOf(page, s),
        ]),
      ]
      const low: string[] = []
      let read = { text: 0, lines: 0 }
      for (const [where, go] of positions) {
        await go()
        await page.waitForTimeout(/scene/.test(where) ? 100 : 3200)
        await readPixels(page, 'drawn')
        const glyphs = await page.addStyleTag({
          content:
            '* { -webkit-text-fill-color: transparent !important; text-decoration-color: transparent !important }',
        })
        await readPixels(page, 'ground')
        await glyphs.evaluate((el) => (el as Element).remove())
        const found = await lowContrast(page)
        low.push(...found.low.map((l) => `${where}: ${l}`))
        read = {
          text: read.text + found.text,
          lines: read.lines + found.lines,
        }
      }
      expect(read.text).toBeGreaterThan(300)
      expect(read.lines).toBeGreaterThan(150)
      expect(low).toEqual([])
    })

  test('no sideways scroll from 320 to 1920 wide, 540 included', async ({
    page,
  }) => {
    await page.goto(URL)
    for (const width of [320, 360, 390, 540, 768, 1024, 1280, 1920]) {
      await page.setViewportSize({ width, height: 800 })
      await settle(page)
      const wide = await page.evaluate(
        () => document.documentElement.scrollWidth - innerWidth,
      )
      expect(wide, `${width}`).toBeLessThanOrEqual(0)
    }
  })

  test('the gauge on the edge covers no text and fills from the open to the close', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 664 })
    await page.goto(URL)
    await settle(page)
    const gauge = page.locator('.gauge')
    await expect(gauge).toHaveAttribute('aria-hidden', 'true')
    const fill = () =>
      gauge.evaluate((g) => Number(getComputedStyle(g).getPropertyValue('--p')))
    expect(await fill()).toBe(0)
    let last = 0
    const total = await page.evaluate(
      () => document.documentElement.scrollHeight,
    )
    for (let y = 0; y < total; y += 400) {
      await page.evaluate((t) => scrollTo({ top: t, behavior: 'instant' }), y)
      await page.waitForTimeout(60)
      const p = await fill()
      expect(p).toBeGreaterThanOrEqual(last)
      last = p
      const hit = await page.evaluate(() => {
        const g = document.querySelector('.gauge')!.getBoundingClientRect()
        return [
          ...document.querySelectorAll(
            'main p, main li, main h1, main h2, main a, main button, main td, main th, main span',
          ),
        ]
          .filter((el) =>
            [...el.childNodes].some(
              (n) => n.nodeType === 3 && n.textContent!.trim(),
            ),
          )
          .filter((el) => {
            const range = document.createRange()
            return [...el.childNodes]
              .filter((n) => n.nodeType === 3 && n.textContent!.trim())
              .some((n) => {
                range.selectNodeContents(n)
                return [...range.getClientRects()].some(
                  (r) =>
                    r.height > 0 &&
                    r.left < g.right &&
                    r.right > g.left &&
                    r.top < g.bottom &&
                    r.bottom > g.top,
                )
              })
          })
          .map((el) => el.textContent!.trim().slice(0, 20))
      })
      expect(hit, `at ${y}`).toEqual([])
    }
    await page.evaluate(() =>
      scrollTo({
        top: document.documentElement.scrollHeight,
        behavior: 'instant',
      }),
    )
    await expect.poll(fill).toBeCloseTo(1, 2)
  })

  test('no layout shift while loading and scrolling the whole page', async ({
    page,
  }) => {
    await page.addInitScript(() => {
      const w = window as unknown as { shift: number }
      w.shift = 0
      new PerformanceObserver((list) => {
        for (const e of list.getEntries() as unknown as {
          value: number
          hadRecentInput: boolean
        }[])
          if (!e.hadRecentInput) w.shift += e.value
      }).observe({ type: 'layout-shift', buffered: true })
    })
    for (const [width, height] of [
      [320, 568],
      [390, 664],
      [1280, 400],
      [1280, 800],
    ] as const) {
      await page.setViewportSize({ width, height })
      await page.goto(URL)
      await settle(page)
      const total = await page.evaluate(
        () => document.documentElement.scrollHeight,
      )
      for (let y = 0; y < total; y += 300) {
        await page.evaluate((t) => scrollTo({ top: t, behavior: 'instant' }), y)
        await page.waitForTimeout(30)
      }
      expect(
        await page.evaluate(
          () => (window as unknown as { shift: number }).shift,
        ),
        `${width}x${height}`,
      ).toBeLessThan(0.01)
    }
  })

  test('End, Home and the jump to scene 4 land on finished, readable scenes', async ({
    page,
  }) => {
    for (const [width, height] of [
      [390, 664],
      [1280, 720],
    ] as const) {
      await page.setViewportSize({ width, height })
      await page.goto(URL)
      await settle(page)
      await page.keyboard.press('End')
      await settle(page)
      await expect(page.locator('.menu__row--next')).toBeInViewport()
      expect(
        await page.evaluate(() =>
          [...document.querySelectorAll('.ob-c, .ob-cut')].every((el) =>
            /^matrix\(1, 0, 0, 1, 0, 0\)$|none/.test(
              getComputedStyle(el).transform,
            ),
          ),
        ),
        'every candle is drawn when jumped past',
      ).toBe(true)
      await expect.poll(async () => (await candle(page)).todo).toBe(0)
      await page.keyboard.press('Home')
      await settle(page)
      await expect.poll(() => page.evaluate(() => scrollY)).toBe(0)
      await expect.poll(async () => (await candle(page)).bodyH).toBe(0)
      await expect(page.locator('h1')).toBeInViewport()
      const jump = page.locator('.plates a[href="#s4"]')
      await jump.focus()
      await page.keyboard.press('Enter')
      await settle(page)
      await expect(page.locator('#out-title')).toBeInViewport({ ratio: 1 })
      await page.goBack()
      await settle(page)
      await expect(jump).toBeInViewport()
    }
  })

  test('a finger takes parts out, picks years and lets go of them', async ({
    browser,
  }) => {
    const ctx = await browser.newContext({
      viewport: { width: 390, height: 664 },
      hasTouch: true,
      isMobile: true,
    })
    const page = await ctx.newPage()
    await page.goto(URL)
    await settle(page)
    await middleOf(page, '[data-plates]')
    await settle(page)
    const plate = page.locator('.plate').nth(2)
    await plate.tap()
    await expect(plate).toHaveAttribute('aria-pressed', 'true')
    await plate.tap()
    await expect(plate).toHaveAttribute('aria-pressed', 'false')
    await middleOf(page, '[data-candle-chart] .ob-plot')
    await settle(page)
    const picks = page.locator('.ob-pick')
    const read = page.locator('[data-candle-chart] [data-read]')
    for (let i = 0; i < 12; i++) {
      await picks.nth(i).tap()
      await expect(read).toContainText(String(onebar.years[i].year))
    }
    await expect(page.locator('.ob-pick[aria-pressed="true"]')).toHaveCount(1)
    await picks.nth(11).tap()
    await expect(read).toContainText('Pick a year')
    await ctx.close()
  })

  test('a reload in the middle of every scene comes back to the same place', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 664 })
    await page.goto(URL)
    await settle(page)
    for (const id of ['#s2', '#s4', '#s5', '#s6', '#s7', '#s8']) {
      await middleOf(page, id)
      await settle(page)
      const before = await page.evaluate(() => scrollY)
      await page.reload()
      await settle(page)
      await page.waitForTimeout(300)
      const after = await page.evaluate(() => scrollY)
      expect(Math.abs(after - before), id).toBeLessThanOrEqual(8)
    }
    await page.goto(URL)
    await settle(page)
    await inDay(page, 0.9)
    const before = await page.evaluate(() => scrollY)
    await page.reload()
    await settle(page)
    expect(
      Math.abs((await page.evaluate(() => scrollY)) - before),
    ).toBeLessThanOrEqual(8)
    const c = await candle(page)
    expect(c.rungs).toBeGreaterThan(0)
  })

  test('End, Home and anchor jumps land on a finished or a true frame', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 664 })
    await page.goto(URL)
    await settle(page)
    await page.keyboard.press('End')
    await settle(page)
    await expect(page.locator('.menu__row--next')).toBeInViewport()
    await page.keyboard.press('Home')
    await settle(page)
    await expect.poll(() => page.evaluate(() => scrollY)).toBe(0)
    await page.locator('.plates a').scrollIntoViewIfNeeded()
    await page.locator('.plates a').click()
    await settle(page)
    await expect(page.locator('#out-title')).toBeInViewport()
    await inDay(page, 1)
    await page.keyboard.press('Home')
    await settle(page)
    await inDay(page, 0)
    expect((await candle(page)).bodyH).toBe(0)
  })

  test('a motion preference changed before, during and after the climb leaves a true frame', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 664 })
    await page.goto(URL)
    await settle(page)
    await inDay(page, 0.5)
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.waitForTimeout(300)
    const calm = await candle(page)
    expect(calm.todo).toBe(0)
    await expect(page.locator('[data-hold].is-held')).toHaveCount(0)
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await page.waitForTimeout(300)
    await settle(page)
    await expect(page.locator('[data-hold].is-held')).toHaveCount(1)
    await inDay(page, 0.5)
    const back = await candle(page)
    expect(back.on).toBeGreaterThanOrEqual(0)
    expect(back.readout).not.toMatch(/price path invented/)
  })

  test('axe finds nothing in the middle of any scene', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 664 })
    await page.goto(URL)
    await settle(page)
    for (const id of ['#s1', '#s2', '#s4', '#s5', '#s6', '#s7', '#s8']) {
      await middleOf(page, id)
      await page.waitForTimeout(200)
      const { violations } = await new AxeBuilder({ page }).analyze()
      expect(violations.map((v) => `${id} ${v.id}`)).toEqual([])
    }
    await inDay(page, 0.6)
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([])
    await page.setViewportSize({ width: 1280, height: 800 })
    await settle(page)
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([])
  })

  test('at 125% and 150% text no name covers another and no part cuts its text', async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    for (const [width, height] of [
      [320, 568],
      [360, 640],
      [390, 664],
      [390, 844],
      [768, 1024],
      [844, 390],
      [1280, 800],
      [1920, 1080],
    ] as const) {
      for (const zoom of [100, 125, 150]) {
        await page.setViewportSize({ width, height })
        await page.goto(URL)
        await setTextSize(page, zoom)
        await settle(page)
        const where = `${width} at ${zoom}%`
        const bad = await page.evaluate(() => {
          const shown = (sel: string) =>
            [...document.querySelectorAll(sel)].filter(
              (el) => (el as HTMLElement).offsetWidth > 0,
            )
          const out = shown('.plate')
            .filter((el) => el.scrollHeight > el.clientHeight + 1)
            .map((el) => `cut: ${el.textContent}`)
          for (const sel of [
            '.nm, .readout, .steps li',
            '.tn, .hit',
            '[data-candle-chart] .ob-x',
            '.ob-split .ob-x',
          ]) {
            const boxes = shown(sel).map((el) => ({
              name: el.textContent || el.className,
              r: el.getBoundingClientRect(),
            }))
            boxes.forEach((a, i) =>
              boxes.slice(i + 1).forEach((b) => {
                if (
                  a.r.left < b.r.right - 1 &&
                  b.r.left < a.r.right - 1 &&
                  a.r.top < b.r.bottom - 2 &&
                  b.r.top < a.r.bottom - 2
                )
                  out.push(`${a.name} / ${b.name}`)
              }),
            )
          }
          return out
        })
        expect(bad, where).toEqual([])
        expect(
          await crossed(page, '[data-hold]', NAMES, DAY_LINES),
          where,
        ).toEqual([])
        expect(
          await crossed(page, '[data-out]', '.tn', '.trade, .tsl, .tw'),
          where,
        ).toEqual([])
      }
    }
  })

  test('at 125% and 150% text nothing runs off the screen sideways and the held scene holds or gives way whole', async ({
    browser,
  }) => {
    for (const zoom of [125, 150]) {
      const ctx = await browser.newContext({
        viewport: { width: 390, height: 844 },
      })
      const page = await ctx.newPage()
      const cdp = await ctx.newCDPSession(page)
      await cdp.send('Page.setFontSizes', {
        fontSizes: { standard: (16 * zoom) / 100 },
      })
      await page.goto(URL)
      await settle(page)
      const wide = await page.evaluate(
        () => document.documentElement.scrollWidth - innerWidth,
      )
      expect(wide, `${zoom}%`).toBeLessThanOrEqual(0)
      const held = await page.locator('[data-hold].is-held').count()
      if (held) {
        for (let i = 0; i <= 10; i++) {
          await inDay(page, i / 10)
          const cut = await page.evaluate(
            () =>
              [
                ...document.querySelectorAll(
                  '[data-readout], [data-steps] li, .board .key span, .nm',
                ),
              ].filter((el) => {
                if (getComputedStyle(el).visibility === 'hidden') return false
                const r = el.getBoundingClientRect()
                return (
                  r.top < -1 ||
                  r.bottom > innerHeight + 1 ||
                  r.right > innerWidth - 14
                )
              }).length,
          )
          expect(cut, `${zoom}% at ${i * 10}%`).toBe(0)
          expect(
            await crossed(page, '[data-hold]', NAMES, DAY_LINES),
            `${zoom}% at ${i * 10}%`,
          ).toEqual([])
        }
      } else {
        expect((await candle(page)).todo).toBe(0)
      }
      await ctx.close()
    }
  })
})
