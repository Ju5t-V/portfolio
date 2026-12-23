import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { groupDigits, money } from '../src/components/work/backtest-format'
import backtest from '../src/content/xauusd-backtest.json'
import { readScenes, setTextSize } from './read-scenes'

test.describe.configure({ mode: 'parallel' })

const URL = '/work/xauusd-breakout-systems'
const mdx = readFileSync('src/content/work/xauusd-breakout-systems.mdx', 'utf8')
const steps = [...mdx.matchAll(/^\s+'([^']+)',$/gm)].map((m) => m[1])
const last = backtest.curve.at(-1)!
const hours = (text: string) => {
  const [h, m] = text.split(':').map(Number)
  return h + m / 60
}

async function inDay(page: Page, p: number) {
  await page.evaluate((at) => {
    const hold = document.querySelector<HTMLElement>('[data-hold="day"]')!
    const strip =
      document.querySelector<HTMLElement>('[data-strip]')!.offsetHeight
    const run =
      hold.offsetHeight -
      hold.querySelector<HTMLElement>('.stage')!.offsetHeight
    scrollTo({
      top: hold.getBoundingClientRect().top + scrollY - strip + run * at,
      behavior: 'instant',
    })
  }, p)
  await page.waitForTimeout(120)
  await settled(page)
}

const settled = (page: Page) =>
  page.evaluate(async () => {
    const day = document.querySelector('.day')!
    let same = 0
    let before = ''
    while (same < 4) {
      await new Promise(requestAnimationFrame)
      const now = getComputedStyle(day).backgroundColor
      same = now === before ? same + 1 : 0
      before = now
    }
  })

const middleOf = (page: Page, selector: string) =>
  page.evaluate((s) => {
    const r = document.querySelector(s)!.getBoundingClientRect()
    scrollTo({
      top: r.top + scrollY + r.height / 2 - innerHeight / 2,
      behavior: 'instant',
    })
  }, selector)

const reading = (page: Page) =>
  page.evaluate(() => {
    const q = (s: string) => document.querySelector<HTMLElement>(s)!
    return {
      digits: q('[data-digits]').textContent!,
      note: q('[data-note]').textContent!,
      label: q('[data-chart]').getAttribute('aria-label')!,
      readout: q('[data-readout]').textContent!,
      clip: Number(q('[data-clip]').getAttribute('width')),
      on: [...document.querySelectorAll('[data-steps] li')].findIndex((li) =>
        li.classList.contains('is-on'),
      ),
      todo: document.querySelectorAll('[data-steps] li.is-todo').length,
      sl: getComputedStyle(q('[data-sl="buy"]')).opacity,
      fill: getComputedStyle(q('[data-fill]')).opacity,
    }
  })

test.describe('the rebuilt page', () => {
  test('has its title, canonical and JSON-LD', async ({ page }) => {
    await page.goto(URL)
    await expect(page.locator('h1')).toHaveText('XAUUSD breakout systems')
    await expect(page).toHaveTitle(/^XAUUSD breakout systems — /)
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      'href',
      /\/work\/xauusd-breakout-systems$/,
    )
    const blocks = await page
      .locator('script[type="application/ld+json"]')
      .allTextContents()
    expect(blocks.map((b) => JSON.parse(b)['@type'])).toContain('CreativeWork')
  })

  test('leads on to OneBarGold EA and back to the work list', async ({
    page,
  }) => {
    await page.goto(URL)
    await expect(page.locator('.menu__row--next')).toHaveAttribute(
      'href',
      '/work/onebar-gold-ea',
    )
    await expect(
      page.getByRole('link', { name: /Selected work/ }),
    ).toHaveAttribute('href', '/#work')
    await page.locator('.menu__row--next').click()
    await expect(page).toHaveURL(/\/work\/onebar-gold-ea$/)
  })

  test('keeps every pinned repo link of the MDX and the repo link', async ({
    page,
  }) => {
    await page.goto(URL)
    const links = [...mdx.matchAll(/\]\((https:\/\/github\.com[^)]+)\)/g)].map(
      (m) => m[1],
    )
    expect(links.length).toBe(4)
    for (const href of links)
      await expect(page.locator(`a[href="${href}"]`)).toHaveCount(1)
    await expect(
      page.locator('a[href="https://github.com/Ju5t-V/mt5-expert-advisors"]'),
    ).toHaveCount(1)
  })

  test('lists the ten OnTick steps of the MDX in order', async ({ page }) => {
    await page.goto(URL)
    expect(steps).toHaveLength(10)
    await expect(page.locator('[data-steps] li')).toHaveText(steps)
  })

  test('names the run and the six built lines', async ({ page }) => {
    await page.goto(URL)
    await expect(page.locator('.run__name')).toHaveText(
      'GoldBreakoutEA v1.41, default inputs, XAUUSD M1',
    )
    await expect(page.locator('.built__list li')).toHaveCount(6)
    await expect(page.locator('[data-drawer]')).toContainText('rejected/')
  })

  test('reads fully without JavaScript', async ({ browser }) => {
    const page = await (
      await browser.newContext({ javaScriptEnabled: false })
    ).newPage()
    await page.goto(URL)
    for (const text of [
      'XAUUSD breakout systems',
      'rejected/',
      'Past trail start: trail each tick',
      'The 10x bug',
      'Seven years of days',
      'When it loses',
      'not a promise of future results',
    ]) {
      await expect(page.getByText(text).first()).toBeVisible()
    }
    await expect(page.locator('[data-curve] .bt-line').first()).toHaveAttribute(
      'd',
      /^M0\.0 380\.0/,
    )
    await expect(page.locator('[data-digits]')).toHaveText('00–24')
    await expect(page.locator('.is-held')).toHaveCount(0)
    const sideways = await page.evaluate(
      () => document.documentElement.scrollWidth - innerWidth,
    )
    expect(sideways).toBe(0)
  })

  test('the page stays whole when GSAP is blocked', async ({ page }) => {
    await page.route('**/gsap*.js', (r) => r.abort())
    await page.route('**/ScrollTrigger*.js', (r) => r.abort())
    await page.goto(URL)
    await expect(page.locator('.is-held')).toHaveCount(0)
    await expect(page.locator('.bt-tiles dd').first()).toBeVisible()
    await expect(page.locator('[data-size-x]')).toHaveText('1x')
  })
})

test.describe('the day (scene 3)', () => {
  test('the server clock, chart and steps agree at every point of the scroll', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 })
    await page.goto(URL)
    await expect(page.locator('[data-hold="day"].is-held')).toHaveCount(1)
    const trailT = 12
    const at = [0, 0.03, 0.1, 0.18, 0.25, 0.34, 0.4, 0.5, 0.6, 0.7, 0.85, 1]
    let before = -1
    for (const p of at) {
      await inDay(page, p)
      const r = await reading(page)
      const t = hours(r.digits)
      expect(t, `p=${p}`).toBeGreaterThanOrEqual(before)
      before = t
      expect(r.label).toContain(r.digits)
      expect(r.readout.startsWith(r.digits)).toBe(true)
      expect(r.clip).toBeCloseTo(20 + (t * 560) / 24, -1)
      const due =
        [0, 0.25, 0.5, 0.75, 6, 6.2, 6.4, 6.6, 6.8, trailT].filter(
          (s) => t + 0.017 >= s,
        ).length - 1
      if (t < 24) expect(r.on, `p=${p} at ${r.digits}`).toBe(due)
      expect(r.todo).toBe(due < 0 ? 10 : 9 - due)
      expect(Number(r.sl) > 0, `stops at ${r.digits}`).toBe(t >= 6)
      expect(Number(r.fill) > 0, `fill at ${r.digits}`).toBe(t >= 9.4)
    }
    expect(before).toBe(24)
  })

  test('nothing happens before 06:00 and the day reads 24:00 at the end', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 })
    await page.goto(URL)
    await inDay(page, 0.12)
    const r = await reading(page)
    expect(hours(r.digits)).toBeLessThan(6)
    expect(Number(r.sl)).toBe(0)
    expect(Number(r.fill)).toBe(0)
    await inDay(page, 1)
    await expect(page.locator('[data-digits]')).toHaveText('24:00')
    await expect(page.locator('[data-note]')).toHaveText('Day over')
  })

  test('scrolling back gives the same picture as going forward', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 })
    await page.goto(URL)
    const seen: Record<number, unknown> = {}
    for (const p of [0.2, 0.45, 0.8]) {
      await inDay(page, p)
      seen[p] = await reading(page)
    }
    for (const p of [0.8, 0.45, 0.2, 0]) {
      await inDay(page, p)
      if (p) expect(await reading(page), `p=${p}`).toEqual(seen[p])
    }
    await expect(page.locator('[data-digits]')).toHaveText('00:00')
    expect((await reading(page)).clip).toBeCloseTo(20, 0)
  })

  test('reloading in the middle of the day keeps the clock', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 })
    await page.goto(URL)
    await inDay(page, 0.45)
    const before = await reading(page)
    await page.reload()
    await page.waitForTimeout(800)
    const after = await reading(page)
    expect(hours(after.digits)).toBeGreaterThan(0)
    expect(Math.abs(hours(after.digits) - hours(before.digits))).toBeLessThan(
      0.6,
    )
    expect(after.label).toContain(after.digits)
  })

  test('the chart labels stay inside the chart and off the price line start', async ({
    page,
  }) => {
    for (const [width, height] of [
      [1280, 800],
      [390, 844],
      [768, 1024],
      [360, 640],
    ] as const) {
      await page.setViewportSize({ width, height })
      await page.goto(URL)
      for (const p of [0, 0.2, 0.4, 0.5, 0.7, 1]) {
        await inDay(page, p)
        const bad = await page.evaluate(() => {
          const box = document
            .querySelector('[data-chart]')!
            .getBoundingClientRect()
          return [
            ...document.querySelectorAll<HTMLElement>(
              '[data-chart] .chip, [data-chart] .hrs',
            ),
          ]
            .filter((c) => getComputedStyle(c).visibility === 'visible')
            .filter((c) => {
              const r = c.getBoundingClientRect()
              return (
                r.left < box.left - 1 ||
                r.right > box.right + 1 ||
                r.top < box.top - 1 ||
                r.bottom > box.bottom + 1
              )
            })
            .map((c) => c.textContent)
        })
        expect(bad, `${width}x${height} p=${p}`).toEqual([])
      }
    }
  })

  test('no two visible chart labels overlap', async ({ page }) => {
    for (const [width, height] of [
      [1280, 800],
      [390, 844],
      [320, 640],
    ] as const) {
      await page.setViewportSize({ width, height })
      await page.goto(URL)
      for (const p of [0.05, 0.12, 0.3, 0.5, 0.7, 1]) {
        await inDay(page, p)
        const clash = await page.evaluate(() => {
          const rects = [
            ...document.querySelectorAll<HTMLElement>('[data-chart] .chip'),
          ]
            .filter((c) => getComputedStyle(c).visibility === 'visible')
            .map((c) => ({ t: c.textContent, r: c.getBoundingClientRect() }))
          const out: string[] = []
          rects.forEach((a, i) =>
            rects.slice(i + 1).forEach((b) => {
              if (
                a.r.left < b.r.right &&
                b.r.left < a.r.right &&
                a.r.top < b.r.bottom &&
                b.r.top < a.r.bottom
              )
                out.push(`${a.t} / ${b.t}`)
            }),
          )
          return out
        })
        expect(clash, `${width}x${height} p=${p}`).toEqual([])
      }
    }
  })

  test('the price line is labelled as an illustration, with no scale', async ({
    page,
  }) => {
    await page.goto(URL)
    await expect(page.locator('.chip--tag')).toHaveText(
      /Illustration · no scale/,
    )
    await expect(
      page.locator('[data-chart] .bt-y, [data-chart] .bt-tip'),
    ).toHaveCount(0)
    await expect(page.locator('[data-chart]')).not.toContainText(
      /\$|USD|20\d\d/,
    )
  })
})

test.describe('the other scenes', () => {
  test('after the restart the same two orders are still there', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 })
    await page.goto(URL)
    await middleOf(page, '[data-screen]')
    await expect(page.locator('[data-restart-now]')).toHaveText(
      /same two orders are still there/,
      { timeout: 8000 },
    )
    await expect(page.locator('[data-order]')).toHaveCount(2)
    for (const o of await page.locator('[data-order]').all())
      await expect(o).toBeVisible()
    await expect(page.locator('[data-off]')).toBeHidden()
    await expect(page.locator('[data-digits]')).toHaveText('24:00')
    await expect(page.locator('[data-restart-now]')).toContainText('12:00')
  })

  test('the 10x block swells to ten and snaps back to one', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 })
    await page.goto(URL)
    await middleOf(page, '[data-size]')
    await page.waitForFunction(
      () =>
        Number(
          document
            .querySelector('[data-size-x]')!
            .textContent!.replace('x', ''),
        ) >= 8,
      null,
      { timeout: 8000 },
    )
    await page.waitForFunction(
      () =>
        document.querySelector('[data-size-x]')!.textContent === '1x' &&
        getComputedStyle(document.querySelector('[data-blk]')!).transform ===
          'none',
      null,
      { timeout: 8000 },
    )
    await expect(page.locator('[data-size-x]')).toHaveText('1x')
  })

  test('the ten results end net negative and risk ends at a tenth', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 })
    await page.goto(URL)
    await middleOf(page, '[data-rec]')
    await expect(page.locator('[data-risk-x]')).toHaveText('1/10', {
      timeout: 8000,
    })
    const net = await page.evaluate(() =>
      [...document.querySelectorAll<HTMLElement>('[data-bars] li')].reduce(
        (sum, li) =>
          sum +
          (li.classList.contains('up') ? 1 : -1) *
            Number(li.style.getPropertyValue('--h')),
        0,
      ),
    )
    expect(net).toBeLessThan(0)
    await page.waitForTimeout(500)
    const w = await page.evaluate(() => {
      const el = document.querySelector('[data-risk]')!
      return (
        el.getBoundingClientRect().width /
        el.parentElement!.getBoundingClientRect().width
      )
    })
    expect(w).toBeCloseTo(0.1, 1)
  })
})

test.describe('the balance curve (scene 6)', () => {
  test('the figures and the curve are the JSON, with drawdown as large as profit', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 })
    await page.goto(URL)
    const report = page.getByRole('region', { name: 'Strategy Tester report' })
    await expect(report).toContainText(backtest.quality)
    await expect(report).toContainText(backtest.server)
    for (const key of [
      'Total Net Profit',
      'Profit Factor',
      'Total Trades',
      'Equity Drawdown Relative',
      'Equity Drawdown Maximal',
    ] as const) {
      await expect(report.locator('.bt-tiles')).toContainText(
        groupDigits(backtest.figures[key]),
      )
    }
    const sizes = await report
      .locator('.bt-tiles dd:not(.bt-cav)')
      .evaluateAll((els) => els.map((e) => getComputedStyle(e).fontSize))
    expect(new Set(sizes).size).toBe(1)
    await expect(page.locator('.verdict')).toContainText(
      'backtest on MetaQuotes demo price history, not a promise of future results',
    )
    const years = report.getByRole('table', { name: 'Results by year' })
    await expect(years.locator('tbody tr')).toHaveCount(backtest.years.length)
    await expect(years.locator('tr.is-loss')).toHaveCount(
      backtest.years.filter((y) => y.net < 0).length,
    )
    await expect(page.locator('.bt-loss')).toHaveCount(
      backtest.years.filter((y) => y.net < 0).length,
    )
    await report.getByText('All report figures and inputs').click()
    await expect(report).toContainText('Recovery Factor')
    await expect(report).toContainText('InpEntryHour')
  })

  test('a touch on the curve reads that week', async ({ browser }) => {
    const context = await browser.newContext({
      viewport: { width: 390, height: 844 },
      hasTouch: true,
      isMobile: true,
    })
    const page = await context.newPage()
    await page.goto(URL)
    await middleOf(page, '.bt-plot')
    const chart = page.getByRole('slider')
    const box = (await chart.boundingBox())!
    await page.touchscreen.tap(box.x + box.width * 0.25, box.y + box.height / 2)
    const now = Number(await chart.getAttribute('aria-valuenow'))
    expect(Math.abs(now - backtest.curve.length * 0.25)).toBeLessThan(
      backtest.curve.length * 0.1,
    )
    await expect(page.locator('.bt-tip')).toContainText('Week to')
    await expect(page.locator('[data-note]')).toHaveText(
      (await page.locator('.bt-tip span').textContent())! +
        ' · ' +
        (await page.locator('.bt-tip strong').textContent())!,
    )
    await context.close()
  })

  test('the curve draws as the figure scrolls in and is whole whenever the plot is on screen', async ({
    page,
  }) => {
    for (const [width, height] of [
      [1280, 800],
      [390, 844],
      [768, 1024],
    ] as const) {
      await page.setViewportSize({ width, height })
      await page.goto(URL)
      await expect(page.locator('[data-plot][role="slider"]')).toHaveCount(1)
      const state = () =>
        page.evaluate(() => {
          const r = document
            .querySelector('[data-plot]')!
            .getBoundingClientRect()
          return {
            w: Number(
              document.querySelector('[data-draw]')!.getAttribute('width'),
            ),
            whole: r.top >= 0 && r.bottom <= innerHeight,
            gone: r.bottom < 0,
            tip: document.querySelector('.bt-tip')!.textContent!,
          }
        })
      await page.evaluate(() =>
        scrollTo({
          top:
            document.querySelector('[data-plot]')!.getBoundingClientRect().top +
            scrollY -
            innerHeight * 0.95,
          behavior: 'instant',
        }),
      )
      await page.waitForTimeout(300)
      expect((await state()).w, `${width}: start`).toBeLessThan(200)
      let partial = false
      for (let i = 0; i < 80; i++) {
        await page.evaluate(() => scrollBy({ top: 40, behavior: 'instant' }))
        await page.waitForTimeout(70)
        const now = await state()
        if (now.gone) break
        if (now.w > 0 && now.w < 1000) partial = true
        if (now.whole) {
          expect(now.w, `${width}: plot whole at ${i}`).toBe(1000)
          expect(now.tip).toContain(money(last.b, backtest.currency))
        }
      }
      expect(partial, `${width}: drew in steps`).toBe(true)
    }
  })

  test('on a slow connection the curve is never shown finished and then pulled back', async ({
    page,
  }) => {
    let arrived = false
    await page.route('**/xauusd-backtest.json', async (route) => {
      await new Promise((r) => setTimeout(r, 2500))
      arrived = true
      await route.continue()
    })
    await page.setViewportSize({ width: 1280, height: 800 })
    await page.goto(URL, { waitUntil: 'domcontentloaded' })
    await page.evaluate(() =>
      scrollTo({
        top:
          document.querySelector('[data-plot]')!.getBoundingClientRect().top +
          scrollY -
          innerHeight * 0.95,
        behavior: 'instant',
      }),
    )
    const seen: { early: boolean; w: number; tip: string }[] = []
    for (let i = 0; i < 70; i++) {
      seen.push({
        early: !arrived,
        ...(await page.evaluate(() => ({
          w: Number(
            document.querySelector('[data-draw]')!.getAttribute('width'),
          ),
          tip: getComputedStyle(document.querySelector('.bt-tip')!).visibility,
        }))),
      })
      await page.waitForTimeout(50)
    }
    expect(seen.some((x) => x.early)).toBe(true)
    expect(seen.filter((x) => x.w >= 1000)).toEqual([])
    expect(seen.filter((x) => x.early && x.tip === 'visible')).toEqual([])
  })

  test('picking a week shows the whole curve, by key', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto(URL)
    const plot = page.locator('[data-plot][role="slider"]')
    await expect(plot).toHaveCount(1)
    await plot.scrollIntoViewIfNeeded()
    await page.evaluate(() =>
      scrollTo({
        top:
          document.querySelector('[data-plot]')!.getBoundingClientRect().top +
          scrollY -
          innerHeight * 0.9,
        behavior: 'instant',
      }),
    )
    await page.waitForTimeout(200)
    await plot.focus()
    await page.keyboard.press('End')
    expect(
      Number(await page.locator('[data-draw]').getAttribute('width')),
    ).toBe(1000)
    await page.keyboard.press('Home')
    await page.keyboard.press('ArrowUp')
    await expect(plot).toHaveAttribute('aria-valuenow', '1')
    await page.keyboard.press('ArrowDown')
    await expect(plot).toHaveAttribute('aria-valuenow', '0')
    await page.keyboard.press('ArrowUp')
    await page.keyboard.press('ArrowUp')
    await expect(plot).toHaveAttribute('aria-valuenow', '2')
  })

  test('the tile figures never wrap a sign or unit away from the number', async ({
    page,
  }) => {
    for (const width of [320, 390, 768]) {
      await page.setViewportSize({ width, height: 800 })
      await page.goto(URL)
      const split = await page.evaluate(() =>
        [...document.querySelectorAll('.bt-tiles dd .nb')]
          .filter((s) => s.getClientRects().length > 1)
          .map((s) => s.textContent),
      )
      expect(split, `${width}`).toEqual([])
    }
  })
})

test.describe('motion preference', () => {
  test('reduced motion holds nothing and shows every scene finished', async ({
    browser,
  }) => {
    const page = await (
      await browser.newContext({
        reducedMotion: 'reduce',
        viewport: { width: 1280, height: 800 },
      })
    ).newPage()
    await page.goto(URL)
    await expect(page.locator('.is-held')).toHaveCount(0)
    await expect(page.locator('[data-size-x]')).toHaveText('1x')
    await expect(page.locator('[data-risk-x]')).toHaveText('1/10')
    await expect(page.locator('[data-order]').first()).toBeVisible()
    await expect(page.locator('[data-draw]')).toHaveAttribute('width', '1000')
    await expect(page.locator('.bt-tip')).toContainText(
      money(last.b, backtest.currency),
    )
    await middleOf(page, '#s3')
    await expect(page.locator('[data-digits]')).toHaveText(/^(00:00|24:00)$/)
  })

  test('switching the preference in scene 5 or 6 leaves nothing at zero or stuck', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 })
    await page.goto(URL)
    await middleOf(page, '[data-size]')
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.waitForTimeout(500)
    await expect(page.locator('[data-size-x]')).toHaveText('1x')
    await expect(page.locator('.is-held')).toHaveCount(0)
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await page.waitForTimeout(600)
    await expect(page.locator('.is-held')).toHaveCount(1)
    await middleOf(page, '.bt-plot')
    await expect(page.locator('.bt-tip strong')).toHaveText(/USD [\d,]+\.\d\d/)
    await expect(page.locator('[data-digits]')).toHaveText(/^\d\d:\d\d$/)
  })
})

test.describe('around the page', () => {
  test('End, Home and anchor jumps leave the strip agreeing with the scene', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 })
    await page.goto(URL)
    await page.keyboard.press('End')
    await page.waitForTimeout(700)
    await expect(page.locator('[data-digits]')).toHaveText('24:00')
    await page.keyboard.press('Home')
    await page.waitForTimeout(700)
    await expect(page.locator('[data-digits]')).toHaveText('00:00')
    for (const [id, digits] of [
      ['s4', '24:00'],
      ['s5', '24:00'],
      ['s6', '24:00'],
      ['s7', '24:00'],
      ['s8', '24:00'],
    ]) {
      await page.goto(`${URL}#${id}`)
      await page.waitForTimeout(700)
      await expect(page.locator('[data-digits]'), id).toHaveText(digits)
    }
  })

  test('the strip agrees with every scene at its middle', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 })
    await page.goto(URL)
    const want = {
      s1: '00:00',
      s2: '00:00',
      s4: '24:00',
      s5: '24:00',
      s6: '24:00',
      s7: '24:00',
    } as const
    for (const [id, digits] of Object.entries(want)) {
      await middleOf(page, `#${id}`)
      await page.waitForTimeout(200)
      await expect(page.locator('[data-digits]'), id).toHaveText(digits)
    }
  })

  test('the two range lines are decoration, never a keyboard stop', async ({
    page,
  }) => {
    await page.goto(URL)
    await expect(page.locator('.range')).toHaveAttribute('aria-hidden', 'true')
    expect(
      await page
        .locator('.range')
        .evaluate((e) => getComputedStyle(e).pointerEvents),
    ).toBe('none')
  })

  test('keyboard focus reaches the exit links and the slider shows a ring', async ({
    page,
  }) => {
    await page.goto(URL)
    await expect(page.locator('[data-plot][role="slider"]')).toHaveCount(1)
    const seen = new Set<string>()
    for (let i = 0; i < 40; i++) {
      await page.keyboard.press('Tab')
      seen.add(
        await page.evaluate(
          () =>
            document.activeElement?.getAttribute('href') ??
            document.activeElement?.getAttribute('role') ??
            '',
        ),
      )
    }
    expect(seen.has('/work/onebar-gold-ea')).toBe(true)
    expect(seen.has('/#work')).toBe(true)
    expect(seen.has('slider')).toBe(true)
    const ring = await page.evaluate(() => {
      const el = document.querySelector<HTMLElement>('[role="slider"]')!
      el.focus()
      const c = getComputedStyle(el)
      return {
        outline: c.outlineStyle !== 'none' && parseFloat(c.outlineWidth) > 0,
        shadow: c.boxShadow !== 'none',
      }
    })
    expect(ring.outline || ring.shadow).toBe(true)
  })

  test('has no layout shift while scrolling the whole page', async ({
    page,
  }) => {
    await page.goto(URL)
    await page.evaluate(() => {
      ;(window as unknown as { cls: number }).cls = 0
      new PerformanceObserver((l) => {
        for (const e of l.getEntries() as unknown as {
          value: number
          hadRecentInput: boolean
        }[])
          if (!e.hadRecentInput)
            (window as unknown as { cls: number }).cls += e.value
      }).observe({ type: 'layout-shift', buffered: true })
    })
    const h = await page.evaluate(() => document.documentElement.scrollHeight)
    for (let y = 0; y < h; y += 400) {
      await page.evaluate((t) => scrollTo(0, t), y)
      await page.waitForTimeout(40)
    }
    expect(
      await page.evaluate(() => (window as unknown as { cls: number }).cls),
    ).toBeLessThan(0.01)
  })

  for (const [name, selector] of [
    ['the hero', '#s1'],
    ['what I built', '#s2'],
    ['the restart', '#s4'],
    ['the bug', '#s5'],
    ['the balance curve', '.bt-plot'],
    ['the losing run', '#s7'],
    ['the exit', '#s8'],
  ] as const) {
    test(`axe is clean in the middle of ${name}`, async ({ page }) => {
      await page.goto(URL)
      await middleOf(page, selector)
      await page.waitForTimeout(500)
      const { violations } = await new AxeBuilder({ page }).analyze()
      expect(violations.map((v) => v.id)).toEqual([])
    })
  }

  for (const p of [0.05, 0.3, 0.5, 0.8]) {
    test(`axe is clean in the day at ${p}`, async ({ page }) => {
      await page.setViewportSize({ width: 1280, height: 800 })
      await page.goto(URL)
      await inDay(page, p)
      const { violations } = await new AxeBuilder({ page }).analyze()
      expect(violations.map((v) => v.id)).toEqual([])
    })
  }

  for (const width of [320, 360, 390, 540, 600, 768, 1024, 1920]) {
    test(`${width} wide: no sideways scroll`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 })
      await page.goto(URL)
      await page.waitForTimeout(300)
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth - innerWidth,
        ),
      ).toBe(0)
      await page.locator('.bt-details summary').click()
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth - innerWidth,
        ),
      ).toBe(0)
    })
  }
})

const none = { cutWhileHeld: [], neverWhole: [], sideways: 0 }

async function sized(page: Page, width: number, height: number) {
  await page.setViewportSize({ width, height })
  await page.goto(URL)
  const { cutWhileHeld, neverWhole, held, stripHeights } =
    await readScenes(page)
  const sideways = await page.evaluate(
    () => document.documentElement.scrollWidth - innerWidth,
  )
  const parts = held.length
    ? await page.evaluate(() => {
        const strip = document
          .querySelector<HTMLElement>('[data-strip]')!
          .getBoundingClientRect().bottom
        const out: string[] = []
        const hold = document.querySelector<HTMLElement>('[data-hold="day"]')!
        const stage = hold.querySelector<HTMLElement>('.stage')!
        const run = hold.offsetHeight - stage.offsetHeight
        for (const p of [0, 0.23, 0.5, 1]) {
          scrollTo({
            top: hold.getBoundingClientRect().top + scrollY - strip + run * p,
            behavior: 'instant',
          })
          for (const sel of [
            '[data-chart]',
            '.key',
            '[data-readout]',
            '.tkt',
            '[data-steps]',
          ]) {
            const r = document.querySelector(sel)!.getBoundingClientRect()
            if (
              r.top < strip - 1 ||
              r.bottom > innerHeight + 1 ||
              r.left < 0 ||
              r.right > innerWidth + 1
            )
              out.push(`${sel} at ${p}`)
          }
        }
        return out
      })
    : []
  return {
    held,
    stripHeights,
    text: { cutWhileHeld, neverWhole, sideways },
    parts,
  }
}

test.describe('sizes', () => {
  for (const width of [320, 360, 390, 540, 760, 761, 1024, 1280, 1920]) {
    test(`${width} wide: the held day and the chart are never cut`, async ({
      page,
    }) => {
      test.slow()
      for (const height of [320, 480, 640, 800, 1200]) {
        const r = await sized(page, width, height)
        expect(r.text, `${width}x${height}`).toEqual(none)
        expect(r.parts, `${width}x${height}`).toEqual([])
        expect(r.stripHeights, `${width}x${height}`).toHaveLength(1)
      }
    })
  }

  for (const percent of [125, 150]) {
    test(`with ${percent}% text nothing in the held day is cut`, async ({
      page,
    }) => {
      test.slow()
      await setTextSize(page, percent)
      for (const width of [320, 390, 761, 1280]) {
        for (const height of [640, 800, 1120]) {
          const r = await sized(page, width, height)
          expect(r.text, `${width}x${height}`).toEqual(none)
          expect(r.parts, `${width}x${height}`).toEqual([])
        }
      }
    })
  }

  test('the common phones and laptops hold the day', async ({ page }) => {
    for (const [width, height] of [
      [360, 740],
      [375, 812],
      [390, 844],
      [412, 915],
      [430, 932],
      [820, 1180],
      [1280, 720],
      [1366, 768],
      [1440, 900],
    ]) {
      expect(
        (await sized(page, width, height)).held,
        `${width}x${height}`,
      ).toEqual(['day'])
    }
  })

  for (const [width, from, to] of [
    [390, 844, 700],
    [360, 740, 640],
    [1280, 800, 700],
  ]) {
    test(`${width}x${from} to ${to}: a height change moves nothing`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: from })
      await page.goto(URL)
      await page.waitForTimeout(400)
      await inDay(page, 0.5)
      const snap = () =>
        page.evaluate(() => ({
          y: scrollY,
          digits: document.querySelector('[data-digits]')!.textContent,
          page: document.documentElement.scrollHeight,
        }))
      const before = await snap()
      await page.setViewportSize({ width, height: to })
      await page.waitForTimeout(600)
      expect(await snap()).toEqual(before)
    })
  }

  for (const id of ['s3', 's4', 's6', 's8']) {
    test(`turning the phone keeps the reader in ${id}`, async ({ page }) => {
      await page.setViewportSize({ width: 390, height: 844 })
      await page.goto(URL)
      await page.waitForTimeout(400)
      await middleOf(page, `#${id}`)
      await page.waitForTimeout(300)
      await page.setViewportSize({ width: 844, height: 390 })
      await page.waitForTimeout(700)
      const at = await page.evaluate(
        () =>
          [...document.querySelectorAll('main > section')].findLast(
            (s) => s.getBoundingClientRect().top <= innerHeight / 2,
          )?.id,
      )
      expect(at).toBe(id)
      const strip = () =>
        page
          .locator('[data-strip]')
          .evaluate((e) => (e as HTMLElement).offsetHeight)
      const turned = await strip()
      await page.goto(URL)
      await page.waitForTimeout(300)
      expect(turned, 'the strip fits its new width').toBe(await strip())
    })
  }

  test('the strip never changes height while the notes change', async ({
    page,
  }) => {
    for (const [width, height] of [
      [320, 640],
      [390, 844],
      [1280, 800],
    ]) {
      await page.setViewportSize({ width, height })
      await page.goto(URL)
      const heights = new Set<number>()
      for (
        let y = 0;
        y < (await page.evaluate(() => document.documentElement.scrollHeight));
        y += 300
      ) {
        await page.evaluate((t) => scrollTo(0, t), y)
        heights.add(
          await page
            .locator('[data-strip]')
            .evaluate((e) => (e as HTMLElement).offsetHeight),
        )
      }
      expect(heights.size, `${width}x${height}`).toBe(1)
    }
  })
})

const rgbOf = (c: string) =>
  c
    .match(/[\d.]+/g)!
    .slice(0, 3)
    .map(Number)
const sizesAll = [320, 360, 390, 430, 768, 1024, 1280, 1920] as const
const heightFor = (w: number) => (w <= 430 ? 844 : w === 1920 ? 1080 : 800)

async function labelsOnLines(page: Page) {
  return page.evaluate(() => {
    const pts: { name: string; x: number; y: number }[] = []
    for (const [name, sel] of [
      ['price line', '[data-price]'],
      ['stop line', '[data-trail]'],
      ['buy dashes', '[data-sl="buy"]'],
      ['sell dashes', '[data-sl="sell"]'],
      ['high line', '.hl--hi'],
      ['low line', '.hl--lo'],
      ['buy order', '[data-ord="buy"]'],
      ['sell order', '[data-ord="sell"]'],
    ]) {
      const g = document.querySelector<SVGGeometryElement>(sel)!
      const m = g.getScreenCTM()!
      const len = g.getTotalLength()
      for (let l = 0; l <= len; l += 2) {
        const p = g.getPointAtLength(l)
        const q = new DOMPoint(p.x, p.y).matrixTransform(m)
        pts.push({ name, x: q.x, y: q.y })
      }
    }
    const mark = document.querySelector('[data-fill]')!.getBoundingClientRect()
    if (
      getComputedStyle(document.querySelector('[data-fill]')!).opacity !== '0'
    )
      for (let a = 0; a < 360; a += 15)
        pts.push({
          name: 'fill mark',
          x:
            mark.left +
            mark.width / 2 +
            (mark.width / 2) * Math.cos((a * Math.PI) / 180),
          y:
            mark.top +
            mark.height / 2 +
            (mark.height / 2) * Math.sin((a * Math.PI) / 180),
        })
    const chart = document
      .querySelector('[data-chart]')!
      .getBoundingClientRect()
    const out: string[] = []
    const shown: string[] = []
    for (const chip of document.querySelectorAll<HTMLElement>(
      '[data-chart] .chip',
    )) {
      const c = getComputedStyle(chip)
      if (c.visibility !== 'visible' || c.display === 'none') continue
      const r = chip.getBoundingClientRect()
      shown.push(chip.dataset.chip!)
      if (
        r.left < chart.left ||
        r.right > chart.right ||
        r.top < chart.top ||
        r.bottom > chart.bottom
      )
        out.push(`${chip.textContent} leaves the chart`)
      for (const pt of pts)
        if (
          pt.x > r.left - 2 &&
          pt.x < r.right + 2 &&
          pt.y > r.top - 2 &&
          pt.y < r.bottom + 2
        )
          out.push(`${chip.textContent} covers the ${pt.name}`)
    }
    return { hits: [...new Set(out)], shown }
  })
}

test.describe('review round 1', () => {
  for (const percent of [100, 125, 150]) {
    test(`no label touches the price, the stop, the dashes or the fill at ${percent}% text, at every clock time and size`, async ({
      page,
    }) => {
      test.slow()
      if (percent !== 100) await setTextSize(page, percent)
      for (const width of sizesAll) {
        await page.setViewportSize({ width, height: heightFor(width) })
        await page.goto(URL)
        await page.waitForTimeout(250)
        for (let p = 0; p <= 1.0001; p += 0.05) {
          await inDay(page, p)
          const { hits, shown } = await labelsOnLines(page)
          const at = `${width}@${percent}% p=${p.toFixed(2)}`
          expect(hits, at).toEqual([])
          expect(shown, `${at}: always named`).toEqual(
            expect.arrayContaining(['hi', 'lo']),
          )
          if (percent === 100)
            expect(shown, `${at}: illustration tag`).toContain('tag')
          const t = hours(await page.locator('[data-digits]').innerText())
          if (t >= 9.6 && percent === 100)
            expect(shown, `${at}: fill named`).toContain('fill')
        }
      }
    })
  }

  test('the trailing-stop label rides beside the stop line, not away from it', async ({
    page,
  }) => {
    for (const [width, height] of [
      [1280, 800],
      [390, 844],
    ] as const) {
      await page.setViewportSize({ width, height })
      await page.goto(URL)
      for (const p of [0.85, 0.9, 1]) {
        await inDay(page, p)
        const gap = await page.evaluate(() => {
          const chip = document.querySelector<HTMLElement>(
            '[data-chip="trail"]',
          )!
          if (getComputedStyle(chip).visibility !== 'visible') return null
          const r = chip.getBoundingClientRect()
          const g = document.querySelector<SVGGeometryElement>('[data-trail]')!
          const m = g.getScreenCTM()!
          const clip = Number(
            document.querySelector('[data-clip]')!.getAttribute('width'),
          )
          let best = Infinity
          for (let l = 0; l <= g.getTotalLength(); l += 2) {
            const q = g.getPointAtLength(l)
            if (q.x > clip) break
            const s = new DOMPoint(q.x, q.y).matrixTransform(m)
            best = Math.min(
              best,
              Math.hypot(
                Math.max(r.left - s.x, 0, s.x - r.right),
                Math.max(r.top - s.y, 0, s.y - r.bottom),
              ),
            )
          }
          return best
        })
        expect(gap, `${width} p=${p}`).not.toBeNull()
        expect(gap!, `${width} p=${p}`).toBeLessThan(24)
      }
    }
  })

  test('the chart grows into the room the screen gives it', async ({
    page,
  }) => {
    for (const [width, height, share] of [
      [1280, 800, 0.7],
      [1280, 720, 0.65],
      [390, 844, 0.4],
      [1920, 1080, 0.7],
    ] as const) {
      await page.setViewportSize({ width, height })
      await page.goto(URL)
      await inDay(page, 0.5)
      const m = await page.evaluate(() => {
        const strip = document
          .querySelector('[data-strip]')!
          .getBoundingClientRect().bottom
        return {
          room: innerHeight - strip,
          chart: document.querySelector('[data-chart]')!.getBoundingClientRect()
            .height,
          gap:
            innerHeight -
            document.querySelector('.stage')!.getBoundingClientRect().bottom,
        }
      })
      expect(m.chart / m.room, `${width}x${height}`).toBeGreaterThan(share)
      expect(
        m.gap,
        `${width}x${height}: stage ends at the screen`,
      ).toBeLessThan(3)
    }
  })

  test('the light of the day: night until just before 06:00, then paper, night again late in the evening', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 })
    await page.goto(URL)
    const seen = { night: 0, day: 0 }
    for (let p = 0; p <= 1.0001; p += 0.0125) {
      await inDay(page, p)
      const t = hours(await page.locator('[data-digits]').innerText())
      const c = rgbOf(
        await page
          .locator('.day')
          .evaluate((e) => getComputedStyle(e).backgroundColor),
      )
      const lum = (c[0] + c[1] + c[2]) / 3
      if (t <= 5.5 || t >= 23) {
        expect(lum, `night at ${t.toFixed(2)}`).toBeLessThan(30)
        seen.night++
      } else if (t >= 5.9 && t <= 21) {
        expect(lum, `day at ${t.toFixed(2)}`).toBeGreaterThan(200)
        seen.day++
      } else {
        expect(lum < 30 || lum > 200, `no grey at ${t.toFixed(2)}`).toBe(true)
      }
    }
    expect(seen.night).toBeGreaterThan(10)
    expect(seen.day).toBeGreaterThan(40)
  })

  for (const [width, height] of [
    [1280, 800],
    [390, 844],
  ] as const) {
    test(`contrast holds all through the changing light at ${width}x${height}`, async ({
      page,
    }) => {
      test.slow()
      await page.setViewportSize({ width, height })
      await page.goto(URL)
      for (const p of [
        0, 0.08, 0.12, 0.15, 0.18, 0.22, 0.26, 0.3, 0.34, 0.38, 0.42, 0.46,
        0.55, 0.7, 0.78, 0.84, 0.9, 0.95, 1,
      ]) {
        await inDay(page, p)
        const { violations } = await new AxeBuilder({ page }).analyze()
        expect(
          violations.map(
            (v) => `${v.id}: ${v.nodes.map((n) => n.target).join(' ')}`,
          ),
          `p=${p}`,
        ).toEqual([])
      }
    })
  }

  test('the range lines never cross text anywhere on the page', async ({
    page,
  }) => {
    for (const [width, height] of [
      [390, 844],
      [1280, 800],
      [1920, 1080],
    ] as const) {
      await page.setViewportSize({ width, height })
      await page.goto(URL)
      const total = await page.evaluate(
        () => document.documentElement.scrollHeight,
      )
      for (let y = 0; y < total; y += 160) {
        await page.evaluate((t) => scrollTo({ top: t, behavior: 'instant' }), y)
        const hits = await page.evaluate(() => {
          const gutter = (() => {
            const probe = document.createElement('div')
            probe.style.cssText = 'position:absolute;width:var(--tick)'
            document.querySelector('.range')!.append(probe)
            const w = probe.getBoundingClientRect().width
            probe.remove()
            return w
          })()
          const lines = [
            ...document.querySelectorAll<HTMLElement>('.range i'),
          ].filter((i) => getComputedStyle(i.parentElement!).opacity !== '0')
          const out: string[] = []
          const walk = document.createTreeWalker(
            document.body,
            NodeFilter.SHOW_TEXT,
          )
          for (let n = walk.nextNode(); n; n = walk.nextNode()) {
            if (!n.textContent!.trim()) continue
            const range = document.createRange()
            range.selectNodeContents(n)
            for (const r of range.getClientRects()) {
              if (r.width === 0 || r.bottom < 0 || r.top > innerHeight) continue
              for (const line of lines) {
                const t = line.getBoundingClientRect().top
                if (r.top - 1 > t || r.bottom + 1 < t) continue
                if (
                  r.left < gutter - 0.5 ||
                  r.right > innerWidth - gutter + 0.5
                )
                  out.push(
                    `${n.textContent!.trim().slice(0, 30)} at ${Math.round(r.left)}`,
                  )
              }
            }
          }
          return out
        })
        expect(hits, `${width} scroll ${y}`).toEqual([])
      }
    }
  })

  test('the clock runs once through scenes 1 to 3 and never goes back', async ({
    page,
  }) => {
    for (const [width, height] of [
      [1280, 800],
      [390, 844],
    ] as const) {
      await page.setViewportSize({ width, height })
      await page.goto(URL)
      const total = await page.evaluate(
        () => document.documentElement.scrollHeight,
      )
      let before = 0
      let over = false
      for (let y = 0; y < total; y += 120) {
        await page.evaluate((t) => scrollTo({ top: t, behavior: 'instant' }), y)
        await page.waitForTimeout(25)
        const digits = await page.locator('[data-digits]').innerText()
        const t = hours(digits)
        expect(t, `${width} at ${y}`).toBeGreaterThanOrEqual(before)
        before = t
        if (t === 24) over = true
        if (over) expect(digits, `${width} at ${y}`).toBe('24:00')
      }
      expect(over).toBe(true)
    }
  })

  test('the five figures sit in one row on a wide screen, drawdown as large as profit', async ({
    page,
  }) => {
    for (const width of [1280, 1920]) {
      await page.setViewportSize({ width, height: 900 })
      await page.goto(URL)
      const rows = await page.evaluate(() => ({
        tops: [...document.querySelectorAll('.bt-tiles > div')].map((d) =>
          Math.round(d.getBoundingClientRect().top),
        ),
        sizes: [...document.querySelectorAll('.bt-tiles dd:not(.bt-cav)')].map(
          (d) => getComputedStyle(d).fontSize,
        ),
        count: document.querySelectorAll('.bt-tiles dd:not(.bt-cav)').length,
      }))
      expect(new Set(rows.tops).size, `${width}`).toBe(1)
      expect(new Set(rows.sizes).size).toBe(1)
      expect(rows.count).toBe(5)
    }
    for (const key of [
      'Equity Drawdown Relative',
      'Equity Drawdown Maximal',
    ] as const)
      await expect(page.locator('.bt-dd')).toContainText(
        groupDigits(backtest.figures[key]),
      )
  })

  test('the lines that split the 10x bar into tenths can be seen', async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.setViewportSize({ width: 1280, height: 800 })
    await page.goto(URL)
    await page.addStyleTag({
      content: '.size__blk, .size__ghost { visibility: hidden }',
    })
    const shot = await page.locator('.size__track').screenshot()
    const lines = await page.evaluate(async (base64) => {
      const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0))
      const image = await createImageBitmap(new Blob([bytes]))
      const ctx = new OffscreenCanvas(image.width, 1).getContext('2d')!
      ctx.drawImage(image, 0, -Math.floor(image.height / 2))
      const { data } = ctx.getImageData(0, 0, image.width, 1)
      const lum = (x: number) =>
        [0.2126, 0.7152, 0.0722].reduce((sum, weight, i) => {
          const u = data[x * 4 + i] / 255
          return (
            sum +
            weight * (u <= 0.03928 ? u / 12.92 : ((u + 0.055) / 1.055) ** 2.4)
          )
        }, 0)
      return Array.from({ length: image.width - 20 }, (_, i) => i + 10).filter(
        (x) => (lum(20) + 0.05) / (lum(x) + 0.05) >= 3,
      )
    }, shot.toString('base64'))
    expect(lines).toHaveLength(9)
  })

  test('"fixed the 10x bug" is a result of scene 5, not a limit', async ({
    page,
  }) => {
    await page.goto(URL)
    await expect(page.locator('#s5')).toContainText(
      'Fixed the 10x position-oversizing bug',
    )
    await expect(page.locator('#s8')).not.toContainText('Fixed the 10x')
  })

  test('the backtest caveat travels with the figures, the curve and the profit tile', async ({
    page,
  }) => {
    await page.goto(URL)
    for (const where of [
      '.bt-tiles > div:first-child',
      '.bt-dd',
      '.bt-fig figcaption',
    ])
      await expect(page.locator(where).first(), where).toContainText(
        /not a promise of future results/i,
      )
  })

  test('no leftover hooks on the page', async ({ page }) => {
    await page.goto(URL)
    for (const hook of [
      'data-tkt',
      'data-lot',
      'data-capnote',
      'data-currency',
      'data-built',
    ])
      await expect(page.locator(`[${hook}]`), hook).toHaveCount(0)
  })

  for (const [id, digits] of [
    ['s1', '00:00'],
    ['s2', '00:00'],
    ['s4', '24:00'],
    ['s5', '24:00'],
    ['s6', '24:00'],
    ['s7', '24:00'],
    ['s8', '24:00'],
  ] as const) {
    test(`reloading in scene ${id} keeps the place and the clock`, async ({
      page,
    }) => {
      await page.setViewportSize({ width: 1280, height: 800 })
      await page.goto(URL)
      await middleOf(page, `#${id}`)
      await page.waitForTimeout(300)
      const y = await page.evaluate(() => scrollY)
      await page.reload()
      await page.waitForTimeout(900)
      expect(
        Math.abs((await page.evaluate(() => scrollY)) - y),
      ).toBeLessThanOrEqual(8)
      await expect(page.locator('[data-digits]')).toHaveText(digits)
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth - innerWidth,
        ),
      ).toBe(0)
    })
  }

  test('switching the preference in scenes 4 and 7 leaves both whole', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 })
    await page.goto(URL)
    await middleOf(page, '[data-screen]')
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.waitForTimeout(500)
    for (const o of await page.locator('[data-order]').all())
      await expect(o).toBeVisible()
    await expect(page.locator('[data-off]')).toBeHidden()
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await page.waitForTimeout(800)
    for (const o of await page.locator('[data-order]').all())
      await expect(o).toBeVisible()
    await middleOf(page, '[data-rec]')
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.waitForTimeout(500)
    await expect(page.locator('[data-risk-x]')).toHaveText('1/10')
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await page.waitForTimeout(900)
    await expect(page.locator('[data-risk-x]')).toHaveText('1/10')
    const heights = await page
      .locator('[data-bars] li')
      .evaluateAll((els) => els.map((e) => e.getBoundingClientRect().height))
    expect(Math.min(...heights)).toBeGreaterThan(4)
    await expect(page.locator('[data-digits]')).toHaveText('24:00')
  })
})

const phones = [
  [375, 548],
  [360, 560],
  [360, 640],
  [375, 667],
  [390, 664],
  [393, 659],
  [412, 730],
  [390, 844],
  [430, 932],
] as const

type Probe = { name: string; kind: 'text' | 'line'; ratio: number }

function probeDay(): Probe[] {
  type Rgba = [number, number, number, number]
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 1
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!
  const parse = (color: string): Rgba => {
    ctx.clearRect(0, 0, 1, 1)
    ctx.fillStyle = color
    ctx.fillRect(0, 0, 1, 1)
    const [r, g, b, a] = ctx.getImageData(0, 0, 1, 1).data
    return [r, g, b, a / 255]
  }
  const over = (top: Rgba, under: Rgba, alpha = 1): Rgba => {
    const a = top[3] * alpha
    return [0, 1, 2]
      .map((i) => top[i] * a + under[i] * (1 - a))
      .concat(1) as Rgba
  }
  const behind = (el: Element | null): Rgba => {
    if (!el) return [255, 255, 255, 1]
    const own = parse(getComputedStyle(el).backgroundColor)
    return own[3] === 1 ? own : over(own, behind(el.parentElement))
  }
  const alphaOf = (el: Element | null): number =>
    el ? Number(getComputedStyle(el).opacity) * alphaOf(el.parentElement) : 1
  const lum = (c: Rgba) => {
    const [r, g, b] = c.slice(0, 3).map((v) => {
      const u = v / 255
      return u <= 0.03928 ? u / 12.92 : ((u + 0.055) / 1.055) ** 2.4
    })
    return 0.2126 * r + 0.7152 * g + 0.0722 * b
  }
  const ratio = (a: Rgba, b: Rgba) => {
    const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x)
    return (hi + 0.05) / (lo + 0.05)
  }
  const out: Probe[] = []
  const add = (
    name: string,
    kind: Probe['kind'],
    el: Element,
    color: string,
    back: Rgba,
  ) => {
    const alpha = alphaOf(el)
    if (!alpha || getComputedStyle(el).visibility !== 'visible') return
    out.push({
      name,
      kind,
      ratio: ratio(over(parse(color), back, alpha), back),
    })
  }
  const stage = document.querySelector('[data-hold="day"] .stage')!
  const chart = stage.querySelector('[data-chart]')!
  for (const sel of [
    '.hl--hi',
    '.hl--lo',
    '.ord--buy',
    '.ord--sell',
    '[data-sl="buy"]',
    '[data-sl="sell"]',
    '[data-price]',
    '[data-trail]',
    '.ax__entry',
  ]) {
    const el = chart.querySelector(sel)!
    add(sel, 'line', el, getComputedStyle(el).stroke, behind(chart))
  }
  for (const el of stage.querySelectorAll('.key svg *'))
    add(
      'key swatch',
      'line',
      el,
      getComputedStyle(el).stroke,
      behind(el.closest('.key')),
    )
  const disc = chart.querySelector('.mark circle')!
  add('fill mark', 'line', disc, getComputedStyle(disc).fill, behind(chart))
  const arrow = chart.querySelector('.mark path')!
  add(
    'fill arrow',
    'line',
    arrow,
    getComputedStyle(arrow).stroke,
    parse(getComputedStyle(disc).fill),
  )
  for (const sel of [
    '[data-tip]',
    '[data-lotbar]',
    '[data-cap]',
    '[data-steps] .is-on',
  ]) {
    const el = stage.querySelector(sel)
    if (el)
      add(
        sel,
        'line',
        el,
        getComputedStyle(el).backgroundColor,
        behind(el.parentElement),
      )
  }
  const track = stage.querySelector('.tkt__track')!
  add(
    'lot track',
    'line',
    track,
    getComputedStyle(track).borderTopColor,
    behind(track),
  )
  const walk = document.createTreeWalker(stage, NodeFilter.SHOW_TEXT)
  for (let n = walk.nextNode(); n; n = walk.nextNode()) {
    const el = n.parentElement!
    if (n.textContent!.trim())
      add(
        n.textContent!.trim(),
        'text',
        el,
        getComputedStyle(el).color,
        behind(el),
      )
  }
  return out
}

async function lightSweep(page: Page, stepPx: number, from = 0, to = 1) {
  await page.evaluate(`window.probeDay = ${probeDay.toString()}`)
  return page.evaluate(
    async ({ stepPx, from, to }) => {
      const probe = (window as unknown as { probeDay: () => Probe[] }).probeDay
      const hold = document.querySelector<HTMLElement>('[data-hold="day"]')!
      const strip =
        document.querySelector<HTMLElement>('[data-strip]')!.offsetHeight
      const run =
        hold.offsetHeight -
        hold.querySelector<HTMLElement>('.stage')!.offsetHeight
      const top = hold.getBoundingClientRect().top + scrollY - strip
      const day = document.querySelector('.day')!
      const frames: { ms: number; clock: string; lum: number; low: Probe[] }[] =
        []
      const frame = async (at: number) => {
        scrollTo({ top: at, behavior: 'instant' })
        const ms = await new Promise<number>(requestAnimationFrame)
        const [r, g, b] = getComputedStyle(day)
          .backgroundColor.match(/[\d.]+/g)!
          .map(Number)
        const seen = probe()
        const least = (kind: Probe['kind']) =>
          seen
            .filter((x) => x.kind === kind)
            .reduce((a, x) => (x.ratio < a.ratio ? x : a))
        frames.push({
          ms,
          clock: document.querySelector('[data-digits]')!.textContent!,
          lum: (r + g + b) / 3,
          low: [least('text'), least('line')],
        })
      }
      const [a, b] = [top + run * from, top + run * to]
      const dir = Math.sign(b - a)
      for (let y = a; dir * (b - y) > 0; y += dir * stepPx) await frame(y)
      for (let i = 0; i < 80; i++) await frame(b)
      return frames
    },
    { stepPx, from, to },
  )
}

const lightChanges = (frames: { lum: number }[]) => {
  let dir = 0
  let rises = 0
  let falls = 0
  for (let i = 1; i < frames.length; i++) {
    const d = Math.sign(frames[i].lum - frames[i - 1].lum)
    if (d && d !== dir) {
      if (d > 0) rises++
      else falls++
      dir = d
    }
  }
  return { rises, falls }
}

test.describe('review round 2', () => {
  for (const [width, height, letters] of [
    ...phones.map(([w, h]) => [w, h, 'exact'] as const),
    ...phones.map(([w, h]) => [w, h, 'rounded'] as const),
  ]) {
    test(`${width}x${height}, ${letters} letter widths: the day is held and moves, with everything in it readable`, async ({
      page,
    }) => {
      test.slow()
      if (letters === 'rounded') {
        test.skip(
          process.platform === 'linux',
          'Linux rounds letter widths by itself',
        )
        await page.addInitScript(() => {
          const sheet = new CSSStyleSheet()
          sheet.replaceSync(
            '.day :is(.key, .tkt, .chip, .hrs) { letter-spacing: 0.4px !important } .day .readout { letter-spacing: 0.2px !important }',
          )
          document.adoptedStyleSheets = [sheet]
        })
      }
      const r = await sized(page, width, height)
      expect(r.held).toEqual(['day'])
      expect(r.text).toEqual(none)
      expect(r.parts).toEqual([])
      const sizes = await page.evaluate(() =>
        ['.key', '.steps', '.tkt', '.readout', '.chip', '.hrs'].map((s) =>
          parseFloat(getComputedStyle(document.querySelector(s)!).fontSize),
        ),
      )
      expect(sizes).toEqual([11, 12, 11, 13, 11, 11])
      const chart = new Set<number>()
      const clocks = new Set<string>()
      for (let p = 0; p <= 1.0001; p += 0.04) {
        await inDay(page, p)
        const now = await page.evaluate(() => ({
          chart: document.querySelector('[data-chart]')!.getBoundingClientRect()
            .height,
          clock: document.querySelector('[data-digits]')!.textContent!,
          cut: [...document.querySelectorAll('.key > *, .tkt > *')].filter(
            (e) => {
              const box = e.getBoundingClientRect()
              return box.bottom > innerHeight || box.right > innerWidth
            },
          ).length,
        }))
        chart.add(now.chart)
        clocks.add(now.clock)
        expect(now.cut).toBe(0)
        const { hits, shown } = await labelsOnLines(page)
        expect(hits, `at ${now.clock}`).toEqual([])
        expect(shown, `at ${now.clock}`).toEqual(
          expect.arrayContaining(['hi', 'lo', 'tag']),
        )
        if (hours(now.clock) >= 9.6) expect(shown).toContain('fill')
      }
      expect(clocks.size).toBeGreaterThan(20)
      expect(chart.size, 'the chart keeps one height').toBe(1)
      expect([...chart][0]).toBeGreaterThanOrEqual(height < 640 ? 176 : 240)
    })
  }

  for (const [width, height] of [
    [390, 664],
    [1280, 800],
  ] as const) {
    test(`text and lines stand out from what is behind them at every clock time at ${width}x${height}`, async ({
      page,
    }) => {
      test.slow()
      await page.setViewportSize({ width, height })
      await page.goto(URL)
      await page.evaluate(() => document.fonts.ready)
      for (const [from, to] of [
        [0, 1],
        [1, 0],
      ]) {
        const frames = await lightSweep(page, 15, from, to)
        expect(new Set(frames.map((f) => f.clock)).size).toBeGreaterThan(60)
        const bad = frames.flatMap((f) =>
          f.low
            .filter((x) => x.ratio < (x.kind === 'text' ? 4.5 : 3))
            .map((x) => `${f.clock} ${x.name} ${x.ratio.toFixed(2)}`),
        )
        expect(bad).toEqual([])
      }
    })

    for (const [speed, stepPx] of [
      ['slow', 12],
      ['fast', 160],
      ['very fast', 700],
    ] as const) {
      test(`a ${speed} pass over the day turns the light once each way at ${width}x${height}`, async ({
        page,
      }) => {
        test.slow()
        await page.setViewportSize({ width, height })
        await page.goto(URL)
        await page.evaluate(() => document.fonts.ready)
        for (const [from, to] of [
          [0, 1],
          [1, 0],
        ]) {
          const { rises, falls } = lightChanges(
            await lightSweep(page, stepPx, from, to),
          )
          expect(rises).toBeLessThanOrEqual(1)
          expect(falls).toBeLessThanOrEqual(1)
          if (speed !== 'very fast') expect(rises + falls).toBe(2)
        }
      })
    }
  }

  for (const [when, before, after] of [
    ['daybreak', 0.1, 0.2],
    ['nightfall', 0.85, 0.97],
  ] as const) {
    test(`rocking the scroll over ${when} never flashes`, async ({ page }) => {
      await page.setViewportSize({ width: 390, height: 664 })
      await page.goto(URL)
      await page.evaluate(() => document.fonts.ready)
      const frames: { ms: number; lum: number }[] = await page.evaluate(
        async ([before, after]) => {
          const hold = document.querySelector<HTMLElement>('[data-hold="day"]')!
          const strip =
            document.querySelector<HTMLElement>('[data-strip]')!.offsetHeight
          const run =
            hold.offsetHeight -
            hold.querySelector<HTMLElement>('.stage')!.offsetHeight
          const top = hold.getBoundingClientRect().top + scrollY - strip
          const day = document.querySelector('.day')!
          const out: { ms: number; lum: number }[] = []
          for (let i = 0; i < 240; i++) {
            const at = Math.floor(i / 6) % 2 ? after : before
            scrollTo({ top: top + run * at, behavior: 'instant' })
            const ms = await new Promise<number>(requestAnimationFrame)
            const [r, g, b] = getComputedStyle(day)
              .backgroundColor.match(/[\d.]+/g)!
              .map(Number)
            out.push({ ms, lum: (r + g + b) / 3 })
          }
          return out
        },
        [before, after],
      )
      const turns: number[] = []
      let dir = 0
      for (let i = 1; i < frames.length; i++) {
        const d = Math.sign(frames[i].lum - frames[i - 1].lum)
        if (d && d !== dir) {
          turns.push(frames[i].ms)
          dir = d
        }
      }
      expect(turns.length).toBeGreaterThan(1)
      for (const t of turns)
        expect(
          turns.filter((u) => u >= t && u < t + 1000).length,
        ).toBeLessThanOrEqual(3)
    })
  }

  for (const [width, height] of [
    ...phones,
    [844, 390],
    [768, 1024],
    [1280, 720],
    [1280, 800],
    [1920, 1080],
  ] as const) {
    test(`${width}x${height}: no profit or final balance is on screen without the caveat`, async ({
      page,
    }) => {
      test.slow()
      await page.setViewportSize({ width, height })
      await page.goto(URL)
      await expect(page.locator('[data-plot][role="slider"]')).toHaveCount(1)
      await page.locator('.bt-details summary').click()
      const money = [
        groupDigits(backtest.figures['Total Net Profit']),
        groupDigits(backtest.figures['Gross Profit']),
        ...backtest.years.flatMap((y) =>
          [y.net, y.end].map((v) =>
            v.toLocaleString('en-US', { minimumFractionDigits: 2 }),
          ),
        ),
      ]
      const r = await page.evaluate(async (money) => {
        const bare: string[] = []
        let seen = 0
        const shown = (n: Node, whole: boolean) => {
          const el = n.parentElement!
          const c = getComputedStyle(el)
          if (c.visibility !== 'visible') return false
          const range = document.createRange()
          range.selectNodeContents(n)
          const rects = [...range.getClientRects()].filter((q) => q.width > 1)
          const on = (q: DOMRect) => {
            const x = q.left + q.width / 2
            const y = q.top + q.height / 2
            return document
              .elementsFromPoint(x, y)
              .slice(0, 1)
              .some((e) => e === el || e.contains(el) || el.contains(e))
          }
          const onAny = (q: DOMRect) =>
            q.bottom > 0 && q.top < innerHeight && on(q)
          const onAll = (q: DOMRect) =>
            q.top >= 0 && q.bottom <= innerHeight && on(q)
          return (
            rects.length > 0 && (whole ? rects.every(onAll) : rects.some(onAny))
          )
        }
        const nodes: Node[] = []
        const walk = document.createTreeWalker(
          document.body,
          NodeFilter.SHOW_TEXT,
        )
        for (let n = walk.nextNode(); n; n = walk.nextNode()) nodes.push(n)
        const total = document.documentElement.scrollHeight
        const start =
          document.querySelector('#s5')!.getBoundingClientRect().top + scrollY
        for (let y = start; y < total; y += 40) {
          scrollTo({ top: y, behavior: 'instant' })
          await new Promise(requestAnimationFrame)
          await new Promise(requestAnimationFrame)
          const live = nodes.filter((n) => n.isConnected)
          const note = document.querySelector('[data-note]')!
          const tip = [
            ...document.querySelectorAll('.bt-tip strong'),
            note,
          ].flatMap((e) => [...e.childNodes])
          const all = [...new Set([...live, ...tip])]
          const figures = all.filter(
            (n) =>
              (money.some((m) => n.textContent!.includes(m)) ||
                /USD (?!10,000\.00)[\d,]+\.\d\d/.test(n.textContent!)) &&
              shown(n, false),
          )
          if (!figures.length) continue
          seen++
          const caveat = all.some(
            (n) => /not a promise/i.test(n.textContent!) && shown(n, true),
          )
          if (!caveat)
            bare.push(`${Math.round(y - start)}: ${figures[0].textContent}`)
        }
        return { bare, seen }
      }, money)
      expect(r.seen).toBeGreaterThan(20)
      expect(r.bare).toEqual([])
    })
  }

  test('when the weekly data fails the finished curve stays, with nothing pretending to be a slider', async ({
    page,
  }) => {
    await page.route('**/xauusd-backtest.json', (r) => r.abort())
    await page.setViewportSize({ width: 390, height: 664 })
    await page.goto(URL)
    await page.waitForTimeout(500)
    for (const at of [0.95, 0.7, 0.5]) {
      await page.evaluate(
        (share) =>
          scrollTo({
            top:
              document.querySelector('[data-plot]')!.getBoundingClientRect()
                .top +
              scrollY -
              innerHeight * share,
            behavior: 'instant',
          }),
        at,
      )
      await page.waitForTimeout(150)
      await expect(page.locator('[data-draw]')).toHaveAttribute('width', '1000')
    }
    await expect(page.locator('[data-curve].is-wait')).toHaveCount(0)
    await expect(page.locator('.bt-tip')).toContainText(
      money(last.b, backtest.currency),
    )
    const off = await page.evaluate(() => {
      const plot = document
        .querySelector('[data-plot]')!
        .getBoundingClientRect()
      const line = document.querySelector<SVGPathElement>('.bt-line')!
      const end = line
        .getPointAtLength(line.getTotalLength())
        .matrixTransform(line.getScreenCTM()!)
      const dot = document.querySelector('.bt-dot')!.getBoundingClientRect()
      return {
        dx: Math.abs(dot.left + dot.width / 2 - end.x),
        dy: Math.abs(dot.top + dot.height / 2 - end.y),
        inside: end.x <= plot.right + 1,
      }
    })
    expect(off.dx).toBeLessThan(3)
    expect(off.dy).toBeLessThan(3)
    expect(off.inside).toBe(true)
    await expect(page.locator('[data-plot]')).toHaveAttribute('role', 'img')
    await expect(page.locator('[data-plot]')).not.toHaveCSS(
      'cursor',
      'crosshair',
    )
  })

  test('a touch on the half-drawn curve shows the whole curve', async ({
    browser,
  }) => {
    const context = await browser.newContext({
      viewport: { width: 390, height: 844 },
      hasTouch: true,
      isMobile: true,
    })
    const page = await context.newPage()
    await page.goto(URL)
    await expect(page.locator('[data-plot][role="slider"]')).toHaveCount(1)
    await page.evaluate(() =>
      scrollTo({
        top:
          document.querySelector('[data-plot]')!.getBoundingClientRect().top +
          scrollY -
          innerHeight * 0.85,
        behavior: 'instant',
      }),
    )
    await page.waitForTimeout(300)
    const width = async () =>
      Number(await page.locator('[data-draw]').getAttribute('width'))
    expect(await width()).toBeLessThan(1000)
    const box = (await page.locator('[data-plot]').boundingBox())!
    await page.touchscreen.tap(box.x + box.width * 0.9, box.y + 20)
    expect(await width()).toBe(1000)
    await context.close()
  })

  for (const percent of [100, 150]) {
    test(`the stop line is named from the moment it appears at ${percent}% text`, async ({
      page,
    }) => {
      test.slow()
      if (percent !== 100) await setTextSize(page, percent)
      for (const [width, height] of [
        ...phones,
        [320, 800],
        [768, 1024],
        [1280, 720],
        [1280, 800],
        [1920, 1080],
      ] as const) {
        await page.setViewportSize({ width, height })
        await page.goto(URL)
        await page.waitForTimeout(250)
        const at = `${width}x${height}@${percent}%`
        const { held, seen } = await page.evaluate(async () => {
          const q = <T extends Element>(sel: string) =>
            document.querySelector<T & HTMLElement>(sel)!
          const hold = q('[data-hold="day"]')
          const held = hold.classList.contains('is-held')
          const strip = q('[data-strip]').offsetHeight
          const run = hold.offsetHeight - q('.stage').offsetHeight
          const top = hold.getBoundingClientRect().top + scrollY - strip
          const trail =
            document.querySelector<SVGGeometryElement>('[data-trail]')!
          const swatch = document.querySelector('.key .trail')
          const key = swatch?.closest('.key > *')
          const chip = q('[data-chip="trail"]')
          const [fillT, trailT] = [
            Number(q('[data-fill]').dataset.t),
            Number(trail.dataset.t),
          ]
          const line = Array.from(
            { length: Math.ceil(trail.getTotalLength() / 2) },
            (_, i) => trail.getPointAtLength(i * 2),
          )
          const seen = []
          for (let i = held ? 0 : 60; i <= 60; i++) {
            scrollTo({ top: top + run * (0.4 + i * 0.01), behavior: 'instant' })
            await new Promise(requestAnimationFrame)
            await new Promise(requestAnimationFrame)
            const [h, m] = q('[data-digits]')
              .textContent!.split(':')
              .map(Number)
            const t = h + m / 60
            if (t < fillT + 0.02 || Math.abs(t - trailT) < 0.02) continue
            const c = chip.getBoundingClientRect()
            const box = key?.getBoundingClientRect()
            const ctm = trail.getScreenCTM()!
            const clip = Number(q('[data-clip]').getAttribute('width'))
            seen.push({
              digits: q('[data-digits]').textContent!,
              due: t < trailT ? 'Stop' : 'Trailing stop',
              key: key?.textContent ?? '',
              same: (['stroke', 'strokeWidth'] as const).every(
                (k) =>
                  swatch &&
                  getComputedStyle(swatch)[k] === getComputedStyle(trail)[k],
              ),
              keyWhole:
                !!box &&
                box.top >= 0 &&
                box.bottom <= innerHeight &&
                box.right <= innerWidth,
              chip:
                getComputedStyle(chip).visibility === 'visible'
                  ? chip.textContent!
                  : null,
              gap: Math.min(
                ...line
                  .filter((pt) => pt.x <= clip)
                  .map((pt) => new DOMPoint(pt.x, pt.y).matrixTransform(ctm))
                  .map((pt) =>
                    Math.hypot(
                      Math.max(c.left - pt.x, 0, pt.x - c.right),
                      Math.max(c.top - pt.y, 0, pt.y - c.bottom),
                    ),
                  ),
              ),
            })
          }
          return { held, seen }
        })
        expect(seen.length, at).toBeGreaterThan(held ? 40 : 0)
        for (const r of seen) {
          const now = `${at} at ${r.digits}`
          expect(r.key, now).toMatch(/trailing stop/i)
          expect(r.same, now).toBe(true)
          if (held) expect(r.keyWhole, now).toBe(true)
          expect(r.chip, now).toBe(r.due)
          expect(r.gap, now).toBeLessThan(24)
        }
      }
    })
  }

  test('the intro says scrolling moves the clock only when it does', async ({
    browser,
    page,
  }) => {
    const note = page.getByText('Scroll moves the clock.')
    await page.setViewportSize({ width: 390, height: 664 })
    await page.goto(URL)
    await expect(note).toBeVisible()
    await page.setViewportSize({ width: 844, height: 390 })
    await expect(note).toBeHidden()
    await page.setViewportSize({ width: 390, height: 664 })
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await expect(note).toBeHidden()
    const plain = await browser.newContext({ javaScriptEnabled: false })
    const still = await plain.newPage()
    await still.goto(URL)
    await expect(still.getByText('Scroll moves the clock.')).toBeHidden()
    await plain.close()
  })

  test('before the orders arm the two lines are named in full on phones', async ({
    page,
  }) => {
    for (const [width, height] of phones.filter(([, h]) => h >= 640)) {
      await page.setViewportSize({ width, height })
      await page.goto(URL)
      await page.waitForTimeout(250)
      for (const p of [0, 0.1, 0.2]) {
        await inDay(page, p)
        await expect(page.locator('[data-chip="hi"]')).toHaveText(
          'Previous day high',
        )
        await expect(page.locator('[data-chip="lo"]')).toHaveText(
          'Previous day low',
        )
      }
    }
  })
})
