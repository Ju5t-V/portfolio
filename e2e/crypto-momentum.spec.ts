import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'
import study from '../src/content/studies/crypto-momentum.json'
import rebalance from '../src/content/studies/crypto-momentum-source/rebalance.json'
import { setTextSize } from './read-scenes'

test.describe.configure({ mode: 'parallel' })

const URL = '/work/crypto-momentum'
const mdx = readFileSync('src/content/work/crypto-momentum.mdx', 'utf8')
const minus = (text: string) => text.replace(/^-(?=\d)/, '−')
const [compared, starts, , , , checks] = study.tables
const FIRST = compared.rows.map(([, first]) => minus(first))
const CAVEAT = 'Backtests are not a promise of future results.'
const PHONES = [
  [360, 640],
  [375, 667],
  [390, 664],
  [393, 659],
  [412, 730],
  [390, 844],
  [430, 932],
] as const

const settle = (page: Page, ms = 500) =>
  page.evaluate(async (wait) => {
    await document.fonts.ready
    for (let last = -1, same = 0; same < 4;) {
      await new Promise(requestAnimationFrame)
      same = scrollY === last ? same + 1 : 0
      last = scrollY
    }
    await new Promise((done) => setTimeout(done, wait))
  }, ms)

const jump = async (page: Page, top: number) => {
  await page.evaluate(
    (y) => window.scrollTo({ top: y, behavior: 'instant' }),
    top,
  )
  await settle(page)
}

const inHold = async (page: Page, p: number) => {
  await page.evaluate((at) => {
    const hold = document.querySelector<HTMLElement>('[data-hold]')!
    const run =
      hold.offsetHeight -
      hold.querySelector<HTMLElement>('[data-stage]')!.offsetHeight
    window.scrollTo({
      top: hold.getBoundingClientRect().top + scrollY + run * at,
      behavior: 'instant',
    })
  }, p)
  await settle(page)
}

const toScene = async (page: Page, id: string, at = 0) => {
  await page.evaluate(
    ([sel, frac]) => {
      const r = document.querySelector(sel as string)!.getBoundingClientRect()
      window.scrollTo({
        top: r.top + scrollY + r.height * (frac as number) - 40,
        behavior: 'instant',
      })
    },
    [`#${id}`, at] as const,
  )
  await settle(page, 1500)
}

const problems = (page: Page) =>
  page.evaluate(
    ([first, caveat]) => {
      const bar = document.querySelector('main > .caveat')!
      const floor = bar.getBoundingClientRect().top
      const live = (el: Element) => {
        if (el.closest('details:not([open])')) return false
        for (let e: Element | null = el; e; e = e.parentElement) {
          const s = getComputedStyle(e)
          if (
            s.visibility === 'hidden' ||
            s.display === 'none' ||
            Number(s.opacity) === 0
          )
            return false
          if (s.clipPath === 'inset(0px 100% 0px 0px)') return false
        }
        return true
      }
      const share = (el: Element) => {
        const r = el.getBoundingClientRect()
        if (!r.width || !r.height || !live(el)) return 0
        const seen = Math.min(r.bottom, floor) - Math.max(r.top, 0)
        return Math.max(0, seen) / r.height
      }
      const out: string[] = []
      let figure = false
      for (const nb of document.querySelectorAll('.nb')) {
        const text = nb.textContent!.trim()
        if (!(first as string[]).includes(text) || share(nb) < 0.5) continue
        const box = nb.closest('.wrong, .year, td')!
        const near = [...box.querySelectorAll('.flag')].some(
          (f) =>
            share(f) > 0.99 && /wrong|first published/i.test(f.textContent!),
        )
        if (!near) out.push(`${text} has no "wrong" in view beside it`)
        figure = true
      }
      const early = [
        ...document.querySelectorAll<HTMLElement>('[data-early] .slab'),
      ]
      const fig = document.querySelector<HTMLElement>('.fig--early')
      const sliding = early.some(
        (s) => getComputedStyle(s).transform !== 'none',
      )
      const shown = fig
        ? live(fig)
        : early.some(
            (s) =>
              live(s) && Number(getComputedStyle(s, '::before').opacity) > 0,
          )
      const area = fig
        ? fig.getBoundingClientRect()
        : early[0]?.getBoundingClientRect()
      const lit = (box: DOMRect) => {
        const seen = Math.min(box.bottom, floor) - Math.max(box.top, 0)
        return box.height ? Math.max(0, seen) / box.height : 0
      }
      if (shown && area && lit(area) >= 0.5) {
        if (sliding) out.push('the day figure is cropped mid-slide')
        const day = document.querySelector('.state--first .day')!
        const day$ = day.getBoundingClientRect()
        const word = [...day.querySelectorAll<HTMLElement>('.fig__w, .tag')]
          .filter((w) => /wrong/i.test(w.textContent!) && live(w))
          .some((w) => {
            const range = document.createRange()
            range.selectNodeContents(w)
            const ink = range.getBoundingClientRect()
            return (
              share(w) > 0.99 &&
              ink.left >= day$.left - 0.5 &&
              ink.right <= day$.right + 0.5 &&
              ink.width <= w.getBoundingClientRect().width + 0.5
            )
          })
        if (!word) out.push('+0.68% has no whole "wrong" beside it')
        figure = true
      }
      const r = bar.getBoundingClientRect()
      const hit = document.elementFromPoint(
        r.left + r.width / 2,
        r.top + r.height / 2,
      )
      if (
        !bar.textContent!.includes(caveat as string) ||
        r.bottom > innerHeight + 1 ||
        r.top < 0 ||
        !(hit && bar.contains(hit))
      )
        out.push('the caveat is not in view')
      return { out, figure }
    },
    [FIRST, CAVEAT] as const,
  )

const cutLabels = (page: Page) =>
  page.evaluate(() => {
    const out: string[] = []
    for (const tag of document.querySelectorAll<HTMLElement>('.stage .tag')) {
      if (getComputedStyle(tag).visibility !== 'visible' || !tag.offsetWidth)
        continue
      if (
        tag.closest('.state--fixed') &&
        !document.querySelector('[data-hold].is-corrected') &&
        document.querySelector('[data-hold].is-held')
      )
        continue
      const slab = tag.closest('.slab')!
      const days = tag.closest('.days__in')!.getBoundingClientRect()
      const day = { left: days.left, right: days.right }
      const box = tag.getBoundingClientRect()
      const cell = slab.getBoundingClientRect()
      const text = tag.textContent!
      const range = document.createRange()
      range.selectNodeContents(tag)
      const ink = range.getBoundingClientRect()
      if (
        ink.left < Math.max(cell.left, day.left) - 0.5 ||
        ink.right > Math.min(cell.right, day.right) + 0.5
      )
        out.push(`${text} leaves its plate`)
      if (box.width < ink.width - 0.5) out.push(`${text} is cut`)
      if (parseFloat(getComputedStyle(tag).fontSize) > cell.height + 0.5)
        out.push(`${text} is cut high`)
      for (const x of [ink.left + 1, ink.right - 1]) {
        const hit = document.elementFromPoint(x, ink.top + ink.height / 2)
        if (
          hit &&
          hit.closest('.slab') !== slab &&
          !hit.closest('.state--fixed, .caveat')
        )
          out.push(`${text} is under another plate`)
      }
    }
    return out
  })

test.describe('the rebuilt page', () => {
  test('has its title, canonical and JSON-LD, and one h1', async ({ page }) => {
    await page.goto(URL)
    await expect(page.locator('h1')).toHaveText(
      'Crypto cross-sectional momentum',
    )
    await expect(page).toHaveTitle(/^Crypto cross-sectional momentum — /)
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      'href',
      /\/work\/crypto-momentum$/,
    )
    const blocks = await page
      .locator('script[type="application/ld+json"]')
      .allTextContents()
    expect(blocks.map((b) => JSON.parse(b)['@type'])).toContain('CreativeWork')
  })

  test('leads on to QQQ and back to the work list', async ({ page }) => {
    await page.goto(URL)
    await expect(page.locator('.menu__row--next')).toHaveAttribute(
      'href',
      '/work/qqq-opening-range-breakout',
    )
    await expect(
      page.getByRole('link', { name: /Selected work/ }),
    ).toHaveAttribute('href', '/#work')
    await page.locator('.menu__row--next').click()
    await expect(page).toHaveURL(/\/work\/qqq-opening-range-breakout$/)
  })

  test('keeps every link of the MDX, and only one points at the version with the fault', async ({
    page,
  }) => {
    await page.goto(URL)
    const links = [...mdx.matchAll(/\]\((https:\/\/github\.com[^)]+)\)/g)].map(
      (m) => m[1],
    )
    expect(links).toHaveLength(6)
    for (const href of links)
      await expect(page.locator(`a[href="${href}"]`)).toHaveCount(1)
    await expect(
      page.locator('a[href="https://github.com/Ju5t-V/momorider-indicator"]'),
    ).toHaveCount(1)
    await expect(page.locator('a[href*="b4ab58e"]')).toHaveCount(1)
    await expect(page.locator('a[href*="b4ab58e"]')).toHaveAttribute(
      'href',
      /README\.md$/,
    )
    await expect(
      page.getByText(
        'The backtest scripts linked on this page are the corrected ones.',
      ),
    ).toBeVisible()
  })

  test('lists the seven steps of the rule from the MDX in order', async ({
    page,
  }) => {
    await page.goto(URL)
    const steps = [...mdx.matchAll(/^\s+'([^']+)',$/gm)].map((m) => m[1])
    expect(steps).toHaveLength(7)
    await expect(page.locator('.steps li')).toHaveText(steps)
  })

  test('shows every table of the study with its caption and rows, and its tiles', async ({
    page,
  }) => {
    await page.goto(URL)
    await page.locator('details.fold summary').click()
    for (const t of study.tables) {
      const named = page
        .getByRole('table', { name: t.caption })
        .or(page.getByRole('radiogroup', { name: t.caption }))
      await expect(named, t.caption).toHaveCount(1)
      await expect(named.locator('tbody tr, > li'), t.caption).toHaveCount(
        t.rows.length,
      )
    }
    const text = (await page.locator('main').innerText()).replaceAll('-', '−')
    for (const tile of study.tiles)
      expect(text).toContain(minus(tile.value).replaceAll('-', '−'))
  })

  test('the board ranks the 29 coins of the data, and holds seven long and seven short', async ({
    page,
  }) => {
    await page.goto(URL)
    const rows = page.locator('#s1 .row')
    await expect(rows).toHaveCount(rebalance.coins.length)
    await expect(rows.locator('.row__c')).toHaveText(
      rebalance.coins.map((c) =>
        c.side === 'none' ? c.coin : `${c.coin}, ${c.side}`,
      ),
    )
    expect(await page.locator('#s1 .row--long').count()).toBe(7)
    expect(await page.locator('#s1 .row--short').count()).toBe(7)
    await expect(page.locator('.fix')).toContainText(
      'The figures first published on this page were wrong.',
    )
  })

  test('the plates are weighted by the data and both sides end level', async ({
    page,
  }) => {
    for (const [width, height] of [
      [1280, 800],
      [390, 664],
    ]) {
      await page.setViewportSize({ width, height })
      await page.goto(URL)
      await toScene(page, 's2', 0.3)
      const heights = await page.evaluate(() => {
        const side = (n: string) =>
          [
            ...document.querySelectorAll<HTMLElement>(
              `[data-basket="${n}"] [data-plate]`,
            ),
          ].map((p) => p.getBoundingClientRect().height)
        return { long: side('long'), short: side('short') }
      })
      const sum = (a: number[]) => a.reduce((x, y) => x + y, 0)
      expect(
        Math.abs(sum(heights.long) - sum(heights.short)),
        `${width}`,
      ).toBeLessThan(3)
      const weights = rebalance.coins
        .filter((c) => c.side === 'long')
        .map((c) => Math.abs(c.weight))
      weights.forEach((w, i) =>
        expect(heights.long[i] / sum(heights.long)).toBeCloseTo(
          w / sum(weights),
          1,
        ),
      )
    }
  })

  test('scene 3 puts "First published, wrong" on each of the six figures, as the data has them', async ({
    page,
  }) => {
    await page.goto(URL)
    const plates = page.locator('.wrong')
    await expect(plates).toHaveCount(6)
    for (const [i, [name]] of compared.rows.entries()) {
      await expect(plates.nth(i)).toContainText(name)
      await expect(plates.nth(i)).toContainText(FIRST[i])
      await expect(plates.nth(i).locator('.flag:not(.flag--top)')).toHaveText(
        'First published, wrong',
      )
    }
  })
})

test.describe('scene 4: one day', () => {
  const lanes = (page: Page) => page.locator('.state--first .lanes--after .tag')

  test('names the new basket from the data as one example, never the old one', async ({
    page,
  }) => {
    await page.goto(URL)
    const basket = [
      ...rebalance.coins.filter((c) => c.side === 'long'),
      ...rebalance.coins.filter((c) => c.side === 'short'),
    ].map((c) => c.coin)
    await expect(lanes(page)).toHaveText(basket)
    const eg = page.locator('.state--first .eg')
    await expect(eg).toContainText('17 August 2026')
    await expect(eg).toContainText(
      'one real example that does not show the fault',
    )
    await expect(eg).toContainText(
      `averages over ${rebalance.rebalances} ranking days`,
    )
    const old = await page
      .locator('.state--first .lanes--before, .state--first .lanes--old')
      .allInnerTexts()
    for (const { coin } of rebalance.coins)
      expect(old.join(' ')).not.toContain(coin)
  })

  for (const [width, height] of [
    [390, 664],
    [1280, 800],
    [768, 1024],
    [375, 667],
  ] as const) {
    test(`at ${width}x${height} the slide shows the two real states only, whole labels, and the figure, heading and plates agree`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height })
      await page.goto(URL)
      await expect(page.locator('[data-hold]')).toHaveClass(/is-held/)
      const seen = new Set<string>()
      for (let i = 0; i <= 40; i++) {
        await inHold(page, i / 40)
        const s = await page.evaluate(() => {
          const hold = document.querySelector('[data-hold]')!
          const corrected = hold.classList.contains('is-corrected')
          const early = [
            ...hold.querySelectorAll<HTMLElement>('[data-early] .slab'),
          ]
          const dayBox = hold.querySelector<HTMLElement>('.state--first .day')!
          const inside =
            dayBox.getBoundingClientRect().left +
            dayBox.clientLeft +
            dayBox.clientWidth
          const clip = (sel: string) =>
            getComputedStyle(hold.querySelector(sel)!).clipPath
          return {
            corrected,
            oldShown:
              Number(
                getComputedStyle(hold.querySelector('.state--first .fig--old')!)
                  .opacity,
              ) > 0,
            yellowIn: early.filter(
              (e) => e.getBoundingClientRect().left < inside - 1,
            ).length,
            fixedHead: clip('.state--fixed .state__h'),
            fixedYear: clip('.state--fixed .year'),
          }
        })
        const state = s.corrected ? 'corrected' : 'first'
        seen.add(state)
        if (s.corrected) {
          expect(
            s.yellowIn,
            `p=${i / 40}: no yellow plate left under the corrected figure`,
          ).toBe(0)
          expect(s.oldShown, `p=${i / 40}`).toBe(true)
          expect(s.fixedHead).toBe('inset(0px)')
          expect(s.fixedYear).toBe('inset(0px)')
        } else {
          expect(
            s.oldShown,
            `p=${i / 40}: the old basket's figure never shows beside 52.8%`,
          ).toBe(false)
          expect(s.fixedHead).toBe('inset(0px 100% 0px 0px)')
          expect(s.fixedYear).toBe('inset(0px 100% 0px 0px)')
        }
        expect(await cutLabels(page), `p=${i / 40}`).toEqual([])
        const r = await problems(page)
        expect(r.out, `p=${i / 40}`).toEqual([])
      }
      expect([...seen].sort()).toEqual(['corrected', 'first'])
      await inHold(page, 0)
      await expect(page.locator('.state--fixed .year')).toHaveCSS(
        'clip-path',
        'inset(0px 100% 0px 0px)',
      )
      await expect(page.locator('.state--first .year__v')).toBeVisible()
    })
  }

  test('with motion off both states are in the page, each with its word', async ({
    browser,
  }) => {
    for (const [width, height] of [
      [390, 664],
      [1280, 800],
    ]) {
      const context = await browser.newContext({
        viewport: { width, height },
        reducedMotion: 'reduce',
      })
      const page = await context.newPage()
      await page.goto(URL)
      await expect(page.locator('[data-hold]')).not.toHaveClass(/is-held/)
      await expect(page.locator('.state--first .state__h')).toHaveText(
        'As first published, wrong',
      )
      await expect(page.locator('.state--fixed .state__h')).toHaveText(
        'Corrected',
      )
      await expect(page.locator('.state--first .year')).toContainText(
        'First published, wrong',
      )
      await expect(page.locator('.state--fixed .year')).toContainText(
        'Corrected',
      )
      expect(await cutLabels(page)).toEqual([])
      await context.close()
    }
  })

  test('the first state is read as published and the second as corrected by a screen reader', async ({
    page,
  }) => {
    await page.goto(URL)
    await expect(page.locator('.state--first [role="img"]')).toHaveAttribute(
      'aria-label',
      /^As first published, and wrong: .*\+0\.68%, over 192 ranking days/,
    )
    await expect(page.locator('.state--fixed [role="img"]')).toHaveAttribute(
      'aria-label',
      /^Corrected: .*−0\.06%, over 192 ranking days/,
    )
  })

  test('holds on every phone size and at 125% and 150% text, or gives way whole', async ({
    page,
  }) => {
    test.setTimeout(240_000)
    for (const percent of [100, 125, 150]) {
      for (const [width, height] of PHONES) {
        await page.setViewportSize({ width, height })
        await setTextSize(page, percent)
        await page.goto(URL)
        await settle(page, 300)
        const held = await page
          .locator('[data-hold]')
          .evaluate((h) => h.classList.contains('is-held'))
        for (const p of held ? [0.1, 0.5, 0.95] : [0]) {
          if (held) await inHold(page, p)
          else await toScene(page, 's4', 0.4)
          const box = await page.evaluate(() => {
            const stage = document
              .querySelector('[data-stage]')!
              .getBoundingClientRect()
            const bar = document
              .querySelector('main > .caveat')!
              .getBoundingClientRect()
            return {
              top: stage.top,
              bottom: stage.bottom,
              bar: bar.top,
              over: document.documentElement.scrollWidth - innerWidth,
            }
          })
          if (held) {
            expect(
              box.top,
              `${width}x${height} ${percent}%`,
            ).toBeGreaterThanOrEqual(-1)
            expect(
              box.bottom,
              `${width}x${height} ${percent}%`,
            ).toBeLessThanOrEqual(box.bar + 1)
          }
          expect(box.over).toBeLessThanOrEqual(0)
          expect(
            await cutLabels(page),
            `${width}x${height} ${percent}%`,
          ).toEqual([])
          if (percent === 100)
            expect(
              await page.locator('.stage .tag.is-cut').count(),
              `${width}x${height}: no label that matters is dropped at normal text`,
            ).toBe(0)
        }
      }
    }
  })
})

test.describe('scenes 5 to 8', () => {
  test('five lanes carry the start days of the data and mark the one first published', async ({
    page,
  }) => {
    await page.goto(URL)
    const lanes = page.locator('[data-start]')
    await expect(lanes).toHaveCount(5)
    for (const [i, row] of starts.rows.slice(0, 5).entries()) {
      const lane = lanes.nth(i)
      await expect(lane).toContainText(minus(row[1]))
      await expect(lane).toContainText(minus(row[2]))
      await expect(lane).toContainText(minus(row[3]))
    }
    await expect(page.locator('.start__tag')).toHaveCount(1)
    await expect(page.locator('.start--first .start__tag')).toHaveText(
      'The start day first published',
    )
    await expect(page.locator('.start--first')).toContainText('Day 2')
    await expect(page.locator('.start--sum')).toContainText(
      minus(starts.rows[5][1]),
    )
  })

  test('a start day is picked by mouse, touch and arrow keys, one at a time', async ({
    browser,
  }) => {
    const context = await browser.newContext({
      viewport: { width: 390, height: 664 },
      hasTouch: true,
      isMobile: true,
    })
    const page = await context.newPage()
    await page.goto(URL)
    const lanes = page.locator('[data-start]')
    const checked = () =>
      lanes.evaluateAll((l) => l.map((x) => x.getAttribute('aria-checked')))
    expect(await checked()).toEqual([
      'false',
      'true',
      'false',
      'false',
      'false',
    ])
    await lanes.nth(4).scrollIntoViewIfNeeded()
    await lanes.nth(4).tap()
    expect(await checked()).toEqual([
      'false',
      'false',
      'false',
      'false',
      'true',
    ])
    await lanes.nth(0).click()
    expect(await checked()).toEqual([
      'true',
      'false',
      'false',
      'false',
      'false',
    ])
    await page.keyboard.press('ArrowDown')
    await page.keyboard.press('ArrowDown')
    expect(await checked()).toEqual([
      'false',
      'false',
      'true',
      'false',
      'false',
    ])
    await expect(lanes.nth(2)).toBeFocused()
    await page.keyboard.press('End')
    await page.keyboard.press('ArrowRight')
    expect(await checked()).toEqual([
      'false',
      'false',
      'false',
      'false',
      'true',
    ])
    await page.keyboard.press('Home')
    expect(await checked()).toEqual([
      'true',
      'false',
      'false',
      'false',
      'false',
    ])
    await context.close()
  })

  test('the range bar is the range of the data on a scale through zero, with its heavy zero line inside it', async ({
    page,
  }) => {
    await page.goto(URL)
    await toScene(page, 's6', 0.3)
    const [low, high] = checks.rows
      .find(([n]) => n.startsWith('Sharpe 95%'))![1]
      .split(' to ')
      .map(Number)
    const mid = Number(starts.rows[5][2])
    const g = await page.evaluate(() => {
      const box = (s: string) =>
        document.querySelector(s)!.getBoundingClientRect()
      return {
        axis: box('.range__axis'),
        bar: box('.range__bar'),
        zero: box('.range__zero'),
        est: box('.range__est'),
      }
    })
    const at = (x: number) => (x - g.bar.left) / g.bar.width
    expect(g.bar.left).toBeLessThan(g.zero.left + g.zero.width / 2)
    expect(g.bar.right).toBeGreaterThan(g.zero.left + g.zero.width / 2)
    expect(at(g.zero.left + g.zero.width / 2)).toBeCloseTo(
      (0 - low) / (high - low),
      1,
    )
    expect(at(g.est.left + g.est.width / 2)).toBeCloseTo(
      (mid - low) / (high - low),
      1,
    )
    expect(g.zero.width).toBeGreaterThanOrEqual(5)
    await expect(page.locator('.range__lo')).toHaveText(
      minus(String(low)).replace('−', '−'),
    )
    await expect(page.locator('.range__hi')).toHaveText(String(high))
    await expect(
      page.getByRole('img', { name: /The range includes zero\./ }),
    ).toBeVisible()
    await expect(page.locator('#left-title')).toHaveText(
      'It cannot be told apart from zero',
    )
    await expect(page.locator('#s6')).not.toContainText(/worthless/i)
  })

  test('the code line is struck out on yellow and the new line stands under it when the scene has arrived', async ({
    page,
  }) => {
    await page.goto(URL)
    await toScene(page, 's7', 0.1)
    await expect(page.locator('.diff del')).toHaveText('w=tgt[s]')
    await expect(page.locator('.diff ins')).toHaveText('w=Wp[s]')
    await expect(page.locator('.diff del')).toHaveCSS(
      'background-color',
      'rgb(244, 255, 71)',
    )
    await expect(page.locator('.diff ins')).toHaveCSS('clip-path', 'none')
    const [del, ins] = await page.evaluate(() =>
      ['del', 'ins'].map(
        (s) =>
          document.querySelector(`.diff ${s}`)!.getBoundingClientRect().top,
      ),
    )
    expect(ins).toBeGreaterThan(del)
    await expect(page.locator('.diff')).toHaveAttribute(
      'aria-label',
      'The changed line: w=tgt[s] became w=Wp[s]',
    )
  })

  test('the limits, the repo link and the exit are there', async ({ page }) => {
    await page.goto(URL)
    await expect(page.locator('.ledger--x li')).toHaveCount(5)
    await expect(
      page.getByText(
        'This is research and educational code, not financial advice.',
      ),
    ).toBeVisible()
    await expect(page.getByRole('link', { name: 'The repo' })).toHaveAttribute(
      'href',
      'https://github.com/Ju5t-V/momorider-indicator',
    )
    await expect(page.locator('.caveat')).toHaveText(CAVEAT)
  })
})

test.describe('honesty, by a scroll sweep', () => {
  for (const [width, height] of [
    [390, 664],
    [1280, 800],
  ] as const) {
    for (const calm of [false, true]) {
      test(`at ${width} wide, motion ${calm ? 'off' : 'on'}: every first-published figure has its word in view and the caveat never leaves`, async ({
        browser,
      }) => {
        test.setTimeout(240_000)
        const context = await browser.newContext({
          viewport: { width, height },
          reducedMotion: calm ? 'reduce' : 'no-preference',
        })
        const page = await context.newPage()
        await page.goto(URL)
        await settle(page, 1500)
        const total = await page.evaluate(
          () => document.documentElement.scrollHeight - innerHeight,
        )
        let figures = 0
        for (let y = 0; y <= total; y += Math.round(height / 3)) {
          await jump(page, y)
          const r = await problems(page)
          expect(r.out, `scroll ${y}`).toEqual([])
          if (r.figure) figures++
        }
        await page.locator('details.fold summary').click()
        for (let y = 0; y <= total + 2000; y += Math.round(height / 3)) {
          await jump(page, y)
          expect(
            (await problems(page)).out,
            `scroll ${y} with the table open`,
          ).toEqual([])
        }
        expect(figures).toBeGreaterThan(4)
        await context.close()
      })
    }
  }

  test('no first-published figure is in the page outside a yellow plate, the scene 4 state or a table cell with its word', async ({
    page,
  }) => {
    await page.goto(URL)
    const stray = await page.evaluate((first) => {
      const out: string[] = []
      for (const nb of document.querySelectorAll('.nb'))
        if (
          (first as string[]).includes(nb.textContent!.trim()) &&
          !nb.closest('.wrong, .state--first, td')
        )
          out.push(nb.textContent!)
      return out
    }, FIRST)
    expect(stray).toEqual([])
    const cells = await page.locator('table td .flag').allTextContents()
    expect(cells).toHaveLength(compared.rows.length * 2)
  })
})

test.describe('without scripts, with reduced motion and without 3D', () => {
  test('without scripts every scene reads in full, both states are there and nothing is hidden', async ({
    browser,
  }) => {
    const context = await browser.newContext({
      javaScriptEnabled: false,
      viewport: { width: 390, height: 664 },
    })
    const page = await context.newPage()
    await page.goto(URL)
    for (const id of ['s1', 's2', 's3', 's4', 's5', 's6', 's7', 's8'])
      await expect(page.locator(`#${id}`)).toBeVisible()
    await expect(page.locator('.state--first .state__h')).toBeVisible()
    await expect(page.locator('.state--fixed .state__h')).toBeVisible()
    await expect(page.locator('[data-start]')).toHaveCount(5)
    await expect(page.locator('.how--pick')).toBeVisible()
    await expect(page.locator('.how--pick')).toContainText(
      'The corrected test result changes with the day the cycle starts.',
    )
    await expect(page.locator('.how__pick')).toBeHidden()
    for (const hint of await page.locator('.how:not(.how--pick)').all())
      await expect(hint).toBeHidden()
    const bad = await page.evaluate(
      () =>
        [
          ...document.querySelectorAll('.row, .plate, .wrong, .state, .start'),
        ].filter(
          (e) =>
            getComputedStyle(e).opacity === '0' ||
            getComputedStyle(e).visibility === 'hidden',
        ).length,
    )
    expect(bad).toBe(0)
    expect((await problems(page)).out).toEqual([])
    await context.close()
  })

  test('with reduced motion nothing is held and the board is still', async ({
    browser,
  }) => {
    const context = await browser.newContext({
      viewport: { width: 1280, height: 800 },
      reducedMotion: 'reduce',
    })
    const page = await context.newPage()
    await page.goto(URL)
    await expect(page.locator('[data-hold]')).not.toHaveClass(/is-held/)
    expect(
      await page
        .locator('#s1 .row')
        .first()
        .evaluate((r) => getComputedStyle(r).animationName),
    ).toBe('none')
    await context.close()
  })

  test('works in a browser with no 3D', async ({ playwright, baseURL }) => {
    const browser = await playwright.chromium.launch({
      args: ['--disable-3d-apis'],
    })
    const page = await browser.newPage({ baseURL })
    const errors: string[] = []
    page.on('pageerror', (e) => errors.push(e.message))
    await page.goto(URL)
    await expect(page.locator('h1')).toBeVisible()
    expect(errors).toEqual([])
    await browser.close()
  })

  test('makes no data request: the figures are in the page', async ({
    page,
  }) => {
    const json: string[] = []
    page.on('request', (r) => /\.json/.test(r.url()) && json.push(r.url()))
    await page.goto(URL)
    await settle(page, 800)
    expect(json).toEqual([])
  })
})

test.describe('layout and access', () => {
  test('no sideways scroll from 320 to 1920 wide, 540 included', async ({
    page,
  }) => {
    for (const width of [320, 360, 390, 540, 768, 1024, 1280, 1920]) {
      await page.setViewportSize({ width, height: 800 })
      await page.goto(URL)
      await settle(page, 300)
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth - innerWidth,
        ),
        `${width}`,
      ).toBeLessThanOrEqual(0)
    }
  })

  test('at 768 wide neither the board column nor the too-good plates leave a hole', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 768, height: 1024 })
    await page.goto(URL)
    await settle(page, 1800)
    const hole = await page.evaluate(() => {
      const box = (s: string) =>
        document.querySelector(s)!.getBoundingClientRect()
      return {
        left: box('.bios').top - box('.fix').bottom,
        plates: box('#s3 .note').top - box('.wrongs').bottom,
        view: innerHeight,
      }
    })
    expect(hole.left).toBeLessThan(hole.view * 0.2)
    expect(hole.plates).toBeLessThan(40)
  })

  test('a reload in the middle of every scene comes back to the same place', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 664 })
    await page.goto(URL)
    for (const id of ['s1', 's2', 's3', 's4', 's5', 's6', 's7', 's8']) {
      await toScene(page, id, 0.5)
      const before = await page.evaluate(() => scrollY)
      await page.reload()
      await settle(page, 1500)
      expect(
        Math.abs((await page.evaluate(() => scrollY)) - before),
        id,
      ).toBeLessThanOrEqual(8)
    }
  })

  test('focus never lands under the caveat bar or the top bar', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 664 })
    await page.goto(URL)
    await page.locator('details.fold summary').click()
    const stops = await page
      .locator('main a[href], main summary, main [tabindex="0"]')
      .count()
    for (let i = 0; i < stops; i++) {
      const target = page
        .locator('main a[href], main summary, main [tabindex="0"]')
        .nth(i)
      await target.focus()
      await settle(page, 80)
      const under = await target.evaluate((el) => {
        const r = el.getBoundingClientRect()
        const bar = document
          .querySelector('main > .caveat')!
          .getBoundingClientRect()
        return r.bottom > bar.top + 1 && r.top < bar.bottom
      })
      expect(under, `stop ${i}`).toBe(false)
    }
  })

  test('no layout shift while loading and scrolling the whole page', async ({
    page,
  }) => {
    await page.addInitScript(() => {
      ;(window as unknown as { cls: number }).cls = 0
      new PerformanceObserver((list) => {
        for (const e of list.getEntries() as unknown as {
          value: number
          hadRecentInput: boolean
        }[])
          if (!e.hadRecentInput)
            (window as unknown as { cls: number }).cls += e.value
      }).observe({ type: 'layout-shift', buffered: true })
    })
    await page.setViewportSize({ width: 390, height: 664 })
    await page.goto(URL)
    const total = await page.evaluate(
      () => document.documentElement.scrollHeight,
    )
    for (let y = 0; y < total; y += 300) await jump(page, y)
    expect(
      await page.evaluate(() => (window as unknown as { cls: number }).cls),
    ).toBeLessThan(0.02)
  })

  test('axe finds nothing in the middle of any scene or in the held scene', async ({
    page,
  }) => {
    test.setTimeout(120_000)
    await page.setViewportSize({ width: 390, height: 664 })
    await page.goto(URL)
    for (const id of ['s1', 's2', 's3', 's5', 's6', 's7', 's8']) {
      await toScene(page, id, 0.5)
      expect((await new AxeBuilder({ page }).analyze()).violations, id).toEqual(
        [],
      )
    }
    for (const p of [0.1, 0.9]) {
      await inHold(page, p)
      expect(
        (await new AxeBuilder({ page }).analyze()).violations,
        `hold ${p}`,
      ).toEqual([])
    }
  })
})

test.describe('motion preference changed while reading', () => {
  for (const [width, height] of [
    [390, 664],
    [1280, 800],
  ] as const) {
    test(`at ${width}x${height} the scene at mid-screen stays put when motion is switched off, on, off and on`, async ({
      page,
    }) => {
      test.setTimeout(120_000)
      await page.setViewportSize({ width, height })
      await page.goto(URL)
      await settle(page, 1200)
      const mid = () =>
        page.evaluate(
          () =>
            [...document.querySelectorAll('main > section')]
              .filter((s) => s.getBoundingClientRect().top <= innerHeight / 2)
              .at(-1)!.id,
        )
      for (const place of ['before', 'inside', 'after'] as const) {
        if (place === 'before') await toScene(page, 's3', 0.5)
        if (place === 'inside') await inHold(page, 0.5)
        if (place === 'after') await toScene(page, 's5', 0.5)
        const was = await mid()
        for (const reducedMotion of [
          'reduce',
          'no-preference',
          'reduce',
          'no-preference',
        ] as const) {
          await page.emulateMedia({ reducedMotion })
          await settle(page, 600)
          expect(await mid(), `${place}, ${reducedMotion}`).toBe(was)
        }
      }
    })
  }
})

const SIZES = [
  [320, 568],
  [360, 640],
  [390, 664],
  [412, 730],
  [768, 1024],
  [1280, 800],
  [844, 390],
] as const

test.describe('review round: figures with their word, no lines, any size', () => {
  for (const percent of [100, 125, 150])
    for (const [width, height] of SIZES)
      test(`at ${width}x${height}, ${percent}% text, no wrong figure shows without a whole wrong word, through the slide and the page`, async ({
        page,
      }) => {
        test.setTimeout(180_000)
        await page.setViewportSize({ width, height })
        await setTextSize(page, percent)
        await page.goto(URL)
        await settle(page, 400)
        const held = await page
          .locator('[data-hold]')
          .evaluate((h) => h.classList.contains('is-held'))
        if (held)
          for (let i = 0; i <= 20; i++) {
            await inHold(page, i / 20)
            expect((await problems(page)).out, `p=${i / 20}`).toEqual([])
          }
        const total = await page.evaluate(
          () => document.documentElement.scrollHeight - innerHeight,
        )
        for (let y = 0; y <= total; y += Math.round(height / 2)) {
          await jump(page, y)
          expect((await problems(page)).out, `scroll ${y}`).toEqual([])
        }
      })

  for (const [width, height] of [
    [320, 568],
    [390, 664],
    [768, 1024],
    [1280, 800],
  ] as const)
    test(`at ${width}x${height} no line runs through the day figure, either state`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height })
      await page.goto(URL)
      await settle(page, 400)
      const lines = async (selector: string) => {
        const shot = (
          await page.locator(selector).first().screenshot()
        ).toString('base64')
        return page.evaluate(async (data) => {
          const bytes = Uint8Array.from(atob(data), (c) => c.charCodeAt(0))
          const bitmap = await createImageBitmap(new Blob([bytes]))
          const canvas = new OffscreenCanvas(bitmap.width, bitmap.height)
          const ctx = canvas.getContext('2d', { willReadFrequently: true })!
          ctx.drawImage(bitmap, 0, 0)
          const { data: px } = ctx.getImageData(
            0,
            0,
            bitmap.width,
            bitmap.height,
          )
          let rows = 0
          for (let y = 2; y < bitmap.height - 2; y++) {
            let hits = 0
            for (let x = 6; x < bitmap.width - 6; x++) {
              const i = (y * bitmap.width + x) * 4
              if (
                Math.abs(px[i] - 255) < 8 &&
                Math.abs(px[i + 1] - 179) < 10 &&
                Math.abs(px[i + 2] - 167) < 10
              )
                hits++
            }
            if (hits > (bitmap.width - 12) * 0.6) rows++
          }
          return rows
        }, shot)
      }
      if (
        await page
          .locator('[data-hold]')
          .evaluate((h) => h.classList.contains('is-held'))
      ) {
        await inHold(page, 0.02)
        expect(await lines('.state--first .day'), 'published').toBe(0)
        await inHold(page, 0.98)
        expect(await lines('.state--first .day'), 'corrected').toBe(0)
      } else {
        await toScene(page, 's4', 0.3)
        expect(await lines('.state--first .day'), 'published').toBe(0)
        expect(await lines('.state--fixed .day'), 'corrected').toBe(0)
      }
    })

  test('a height-only resize mid-hold re-checks the fit and a phone address bar moves nothing', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 })
    await page.goto(URL)
    await settle(page, 400)
    await inHold(page, 0.1)
    await page.setViewportSize({ width: 1280, height: 480 })
    await settle(page, 800)
    const fit = await page.evaluate(() => {
      const hold = document.querySelector('[data-hold]')!
      const stage = document
        .querySelector('[data-stage]')!
        .getBoundingClientRect()
      const bar = document
        .querySelector('main > .caveat')!
        .getBoundingClientRect()
      return {
        held: hold.classList.contains('is-held'),
        cut: stage.bottom > bar.top + 1 || stage.top < -1,
      }
    })
    expect(
      fit.held && fit.cut,
      'a held scene that no longer fits is let go',
    ).toBe(false)
    for (const p of [0.1, 0.5])
      if (fit.held) {
        await inHold(page, p)
        expect((await problems(page)).out).toEqual([])
      } else {
        await toScene(page, 's4', p)
        expect((await problems(page)).out).toEqual([])
      }
    await page.setViewportSize({ width: 390, height: 664 })
    await settle(page, 600)
    await toScene(page, 's5', 0.5)
    const mid = () =>
      page.evaluate(
        () =>
          [...document.querySelectorAll('main > section')]
            .filter((s) => s.getBoundingClientRect().top <= innerHeight / 2)
            .at(-1)!.id,
      )
    const was = await mid()
    for (const h of [600, 664, 590, 664]) {
      await page.setViewportSize({ width: 390, height: h })
      await settle(page, 500)
      expect(await mid(), `address bar at ${h}`).toBe(was)
    }
  })

  for (const percent of [100, 125, 150])
    test(`at ${percent}% text no width from 320 to 1920 scrolls sideways, and no figure leaves its plate`, async ({
      page,
    }) => {
      test.setTimeout(180_000)
      await setTextSize(page, percent)
      await page.goto(URL)
      for (const width of [320, 360, 390, 768, 1280, 1920]) {
        await page.setViewportSize({ width, height: 800 })
        await settle(page, 400)
        const r = await page.evaluate(() => {
          const out: string[] = []
          for (const plate of document.querySelectorAll('.wrong')) {
            const box = plate.getBoundingClientRect()
            for (const part of plate.querySelectorAll(
              '.wrong__v, .wrong__k, .flag',
            )) {
              const at = part.getBoundingClientRect()
              if (at.right > box.right + 0.5 || at.left < box.left - 0.5)
                out.push(`${part.className} leaves its plate`)
            }
            const key = plate.querySelector('.wrong__k')!
            const range = document.createRange()
            range.selectNodeContents(key)
            const ink = range.getBoundingClientRect()
            const top = plate
              .querySelector('.flag--top')
              ?.getBoundingClientRect()
            if (
              top &&
              ink.left < top.right &&
              ink.right > top.left &&
              ink.top < top.bottom &&
              ink.bottom > top.top
            )
              out.push(`the stamp covers ${key.textContent}`)
          }
          return {
            over: document.documentElement.scrollWidth - innerWidth,
            out,
          }
        })
        expect(r.over, `${width} wide`).toBeLessThanOrEqual(0)
        expect(r.out, `${width} wide`).toEqual([])
      }
    })

  for (const spacing of [0.4, 0.7])
    for (const [width, height] of [
      [390, 664],
      [1280, 800],
    ] as const)
      test(`${width}x${height}, letters ${spacing}px wider: still held and whole`, async ({
        page,
      }) => {
        test.slow()
        await page.addInitScript((s) => {
          const sheet = new CSSStyleSheet()
          sheet.replaceSync(
            `main :is(p, li, b, span, i, h2, h3) { letter-spacing: ${s}px !important }`,
          )
          document.adoptedStyleSheets = [sheet]
        }, spacing)
        await page.setViewportSize({ width, height })
        await page.goto(URL)
        await settle(page, 400)
        const held = await page
          .locator('[data-hold]')
          .evaluate((h) => h.classList.contains('is-held'))
        for (const p of [0, 0.3, 0.6, 1]) {
          if (held) await inHold(page, p)
          else await toScene(page, 's4', p)
          expect(await cutLabels(page), `p=${p}`).toEqual([])
          expect((await problems(page)).out, `p=${p}`).toEqual([])
        }
      })

  test('keys with Alt, Ctrl or Meta on a start lane are left to the browser', async ({
    page,
  }) => {
    await page.goto(URL)
    const lane = page.locator('[data-start]').nth(1)
    await lane.focus()
    const blocked = await lane.evaluate((el) => {
      const keys = ['ArrowLeft', 'ArrowRight']
      return keys.flatMap((key) =>
        [{ altKey: true }, { ctrlKey: true }, { metaKey: true }].map((mod) => {
          const e = new KeyboardEvent('keydown', {
            key,
            bubbles: true,
            cancelable: true,
            ...mod,
          })
          el.dispatchEvent(e)
          return e.defaultPrevented
        }),
      )
    })
    expect(blocked.every((b) => !b)).toBe(true)
  })

  test('the range labels never overlap, also at larger text on a phone', async ({
    page,
  }) => {
    for (const percent of [100, 125, 150]) {
      await page.setViewportSize({ width: 360, height: 640 })
      await setTextSize(page, percent)
      await page.goto(URL)
      await toScene(page, 's6', 0.3)
      const clash = await page.evaluate(() => {
        const names = ['.range__lo', '.range__z', '.range__m', '.range__hi']
        const boxes = names.map((n) => {
          const range = document.createRange()
          range.selectNodeContents(document.querySelector(n)!)
          return range.getBoundingClientRect()
        })
        return boxes.flatMap((a, i) =>
          boxes
            .slice(i + 1)
            .filter(
              (b) =>
                a.left < b.right &&
                a.right > b.left &&
                a.top < b.bottom &&
                a.bottom > b.top,
            )
            .map(() => `${names[i]} overlaps another label`),
        )
      })
      expect(clash, `${percent}%`).toEqual([])
    }
  })
})
