import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'
import study from '../src/content/studies/qqq-opening-range-breakout.json'
import { lowContrast, readPixels } from './read-pixels'
import { setTextSize } from './read-scenes'

test.describe.configure({ mode: 'parallel' })

const URL = process.env.QQQ_URL ?? '/work/qqq-opening-range-breakout'
const mdx = readFileSync(
  'src/content/work/qqq-opening-range-breakout.mdx',
  'utf8',
)
const steps = [...mdx.matchAll(/^\s+'([^']+)',$/gm)].map((m) => m[1])
const SIZES = [
  [360, 640],
  [375, 667],
  [390, 664],
  [393, 659],
  [412, 730],
  [390, 844],
  [430, 932],
  [1280, 720],
] as const
const PHRASE = 'price only, without dividends or costs'
const CAVEAT = 'Backtests are not a promise of future results.'
const minus = (v: string) => v.replace(/^-/, '−')
const against = study.tables.find((t) => t.caption.startsWith('Against'))!
const periods = study.tables.find((t) => t.caption.startsWith('Tuning'))!
const yearly = study.tables.find((t) => t.caption.startsWith('By year'))!

const settle = (page: Page) =>
  page.evaluate(async () => {
    await document.fonts.ready
    for (let last = -1, same = 0; same < 4;) {
      await new Promise(requestAnimationFrame)
      same = scrollY === last ? same + 1 : 0
      last = scrollY
    }
  })

async function open(page: Page, width: number, height: number) {
  await page.setViewportSize({ width, height })
  await page.goto(URL)
  await settle(page)
}

async function inHold(page: Page, name: string, p: number) {
  await page.evaluate(
    ([n, at]) => {
      const hold = document.querySelector<HTMLElement>(`[data-hold="${n}"]`)!
      const run =
        hold.offsetHeight -
        hold.querySelector<HTMLElement>('.stage')!.offsetHeight
      scrollTo({
        top: hold.getBoundingClientRect().top + scrollY + run * (at as number),
        behavior: 'instant',
      })
    },
    [name, p] as const,
  )
  await settle(page)
}

const middleOf = async (page: Page, selector: string) => {
  await page.evaluate((s) => {
    const r = document.querySelector(s)!.getBoundingClientRect()
    scrollTo({
      top: r.top + scrollY + r.height / 2 - innerHeight / 2,
      behavior: 'instant',
    })
  }, selector)
  await settle(page)
}

type Figure = {
  half: string
  way: string
  who: string
  text: string
  shown: boolean
  whole: boolean
}

const readSplit = (page: Page) =>
  page.evaluate(() => {
    const caveat = document.querySelector('.caveat')!.getBoundingClientRect()
    const whole = (el: Element) => {
      const r = el.getBoundingClientRect()
      return (
        r.top >= 0 &&
        r.left >= 0 &&
        r.right <= innerWidth &&
        r.bottom <= Math.min(innerHeight, caveat.top + 1)
      )
    }
    const shown = (el: Element) => getComputedStyle(el).visibility === 'visible'
    const figures: Figure[] = [...document.querySelectorAll('[data-col]')].map(
      (col) => {
        const b = col.querySelector('b')!
        return {
          half: col.closest('.half')!.classList.contains('half--train')
            ? 'train'
            : 'test',
          way: col.classList.contains('col--up') ? 'up' : 'dn',
          who: col.closest('.pair')!.classList.contains('pair--strat')
            ? 'strategy'
            : 'qqq',
          text: b.textContent!,
          shown: shown(b),
          whole: whole(b),
        }
      },
    )
    const key = document.querySelector(
      '.stage--split > .key span:nth-child(2)',
    )!
    const verdicts = [...document.querySelectorAll('[data-verdict]')].map(
      (v) => ({
        shown: shown(v),
        whole: whole(v),
        size: getComputedStyle(v).fontSize,
        box: v.getBoundingClientRect().toJSON(),
      }),
    )
    return {
      figures,
      verdicts,
      key: { text: key.textContent!, whole: whole(key) },
      caveat: { whole: caveat.top >= 0 && caveat.bottom <= innerHeight },
    }
  })
type Split = Awaited<ReturnType<typeof readSplit>>

function problems(s: Split) {
  const out: string[] = []
  const seen = s.figures.filter((f) => f.shown)
  for (const f of seen) {
    if (!f.whole) out.push(`${f.text} is cut or under the caveat`)
    if (f.who !== 'strategy') continue
    const mate = s.figures.find(
      (m) => m.who === 'qqq' && m.half === f.half && m.way === f.way,
    )!
    if (!mate.shown || !mate.whole)
      out.push(`${f.text} stands without ${mate.text}`)
  }
  if (seen.some((f) => f.who === 'qqq')) {
    if (!s.key.whole || !s.key.text.includes(PHRASE))
      out.push('price-only note not in view with QQQ figures')
  }
  if (seen.length && !s.caveat.whole) out.push('caveat not in view')
  return out
}

const drawnLines = (page: Page) =>
  page.evaluate(() => {
    const root = getComputedStyle(document.documentElement)
    const canvas = document.createElement('canvas').getContext('2d', {
      willReadFrequently: true,
    })!
    const rgb = (css: string): [number, number, number] => {
      canvas.clearRect(0, 0, 1, 1)
      canvas.fillStyle = css
      canvas.fillRect(0, 0, 1, 1)
      const [r, g, b] = canvas.getImageData(0, 0, 1, 1).data
      return [r, g, b]
    }
    const lum = (c: number[]) => {
      const [r, g, b] = c.map((v) => {
        const u = v / 255
        return u <= 0.03928 ? u / 12.92 : ((u + 0.055) / 1.055) ** 2.4
      })
      return 0.2126 * r + 0.7152 * g + 0.0722 * b
    }
    const ratio = (a: number[], b: number[]) => {
      const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x)
      return (hi + 0.05) / (lo + 0.05)
    }
    const body = getComputedStyle(document.body)
    const grounds = [
      rgb(body.getPropertyValue('--clay') || root.getPropertyValue('--clay')),
      rgb(body.getPropertyValue('--deep') || root.getPropertyValue('--deep')),
    ]
    const low: string[] = []
    let seen = 0
    const marks = document.querySelectorAll(
      '.col i, svg [class^="q-"], svg [class^="p-"], .sw, .years i',
    )
    for (const el of marks) {
      const r = el.getBoundingClientRect()
      const s = getComputedStyle(el)
      if (
        s.visibility !== 'visible' ||
        s.display === 'none' ||
        r.bottom < 0 ||
        r.top > innerHeight ||
        (!r.width && !r.height)
      )
        continue
      const paint =
        el instanceof SVGElement
          ? s.stroke !== 'none'
            ? s.stroke
            : s.fill
          : s.backgroundColor !== 'rgba(0, 0, 0, 0)'
            ? s.backgroundColor
            : s.borderTopColor
      if (!paint || paint === 'none') continue
      const colour = rgb(paint)
      seen++
      for (const g of grounds)
        if (ratio(colour, g) < 3 && !el.matches('.q-fill, .q-box, .q-trade'))
          low.push(`${el.getAttribute('class')} ${ratio(colour, g).toFixed(2)}`)
    }
    return { low, seen }
  })

test.describe('the rebuilt page', () => {
  test('has its title, canonical and JSON-LD, and one h1', async ({ page }) => {
    await page.goto(URL)
    await expect(page.locator('h1')).toHaveCount(1)
    await expect(page.locator('h1')).toHaveText('QQQ opening range breakout')
    await expect(page).toHaveTitle(/^QQQ opening range breakout — /)
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      'href',
      /\/work\/qqq-opening-range-breakout$/,
    )
    const blocks = await page
      .locator('script[type="application/ld+json"]')
      .allTextContents()
    expect(blocks.map((b) => JSON.parse(b)['@type'])).toContain('CreativeWork')
  })

  test('leads on to the Fibonacci page and back to the work list', async ({
    page,
  }) => {
    await page.goto(URL)
    await expect(page.locator('.menu__row--next')).toHaveAttribute(
      'href',
      '/work/fibonacci-bos-indicator',
    )
    await expect(
      page.getByRole('link', { name: /Selected work/ }),
    ).toHaveAttribute('href', '/#work')
    await page.locator('.menu__row--next').click()
    await expect(page).toHaveURL(/\/work\/fibonacci-bos-indicator$/)
  })

  test('has no link to the private repo and says why', async ({ page }) => {
    await page.goto(URL)
    const hrefs = await page
      .locator('a[href]')
      .evaluateAll((as) => as.map((a) => a.getAttribute('href')!))
    expect(
      hrefs.filter(
        (h) =>
          h.includes('github.com') || h.includes('qqq-opening-range-breakout/'),
      ),
    ).toEqual([])
    await expect(page.locator('.bounds')).toContainText(
      'The source repo is private, so this page has no link to it.',
    )
  })

  test('lists the eight steps of the MDX in order and marks the three live-only ones', async ({
    page,
  }) => {
    await page.goto(URL)
    expect(steps).toHaveLength(8)
    await expect(page.locator('[data-day8] li p')).toHaveText(steps)
    await expect(page.locator('[data-day8] li.is-live small')).toHaveText(
      Array(3).fill('Live runner only'),
    )
    for (const li of await page.locator('[data-day8] li').all())
      expect(
        await li.evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
      ).toBe(true)
  })

  test('shows the run and every table, bar and year from the data', async ({
    page,
  }) => {
    await page.goto(URL)
    await expect(page.locator('.run')).toHaveText(study.run)
    for (const [name, table, keep] of [
      ['Against', against, [0, 1, 2, 3, 4]],
      ['Tuning', periods, [0, 4, 5]],
      ['By year', yearly, [0, 1, 2, 3, 4]],
    ] as const) {
      const html = page.getByRole('table', { name: new RegExp(`^${name}`) })
      await expect(html.locator('tbody tr')).toHaveCount(table.rows.length)
      await expect(html.locator('thead th')).toHaveText(
        keep.map((i) => table.columns[i]),
      )
      for (const [r, row] of table.rows.entries())
        await expect(
          html.locator('tbody tr').nth(r).locator('th, td'),
        ).toHaveText(keep.map((i) => minus(row[i])))
    }
    for (const tile of study.tiles)
      await expect(page.locator('.notes__tables')).toContainText(
        minus(tile.value),
      )
    const want = against.rows.flatMap((r) => [`+${r[2]}`, minus(r[4])])
    await expect(page.locator('[data-col] b')).toHaveText(want)
    await expect(page.locator('.years li b')).toHaveText(
      yearly.rows.map((r) => r[4]),
    )
  })

  test('says what the MDX says about holding QQQ, in one block across the scene at one size', async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    for (const [w, h] of [
      [1280, 720],
      [390, 664],
    ] as const) {
      await open(page, w, h)
      const v = page.locator('[data-verdict]')
      await expect(v).toHaveText([
        'Holding QQQ made more.',
        'The strategy fell far less.',
      ])
      const sizes = await v.evaluateAll((els) =>
        els.map((e) => getComputedStyle(e).fontSize),
      )
      expect(sizes[0]).toBe(sizes[1])
      const [a, b, test2] = await Promise.all([
        v.nth(0).boundingBox(),
        v.nth(1).boundingBox(),
        page.locator('.half--test .half__n').boundingBox(),
      ])
      const oneLine = Math.abs(a!.y - b!.y) < 4
      const stacked = Math.abs(a!.x - b!.x) < 4 && b!.y > a!.y + a!.height - 4
      expect(oneLine || stacked, `${w}`).toBe(true)
      expect(Math.abs(b!.x - test2!.x), `${w}`).toBeGreaterThan(8)
    }
    await expect(page.locator('.notes .lead')).toContainText(
      'The strategy fell far less on the way: its worst drawdown was less than half of QQQ’s.',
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
      'Which side does price leave by?',
      'One trading day',
      'Year by year',
      'Limits',
    ])
      await expect(
        page.getByRole('heading', { name: text }).first(),
      ).toBeVisible()
    await expect(page.locator('.picks')).toBeHidden()
    for (const day of await page.locator('[data-day]').all())
      await expect(day).toBeVisible()
    for (const f of await page.locator('[data-col] b').all())
      await expect(f).toBeVisible()
    for (const v of await page.locator('[data-verdict]').all())
      await expect(v).toBeVisible()
    await expect(page.locator('.stage--split > .key')).toContainText(PHRASE)
    await expect(page.locator('.caveat')).toHaveText(CAVEAT)
    await plain.close()
  })

  test('with reduced motion nothing is held and every figure is shown, with its pair and the price-only note', async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await open(page, 390, 664)
    await expect(page.locator('.hold.is-held')).toHaveCount(0)
    await expect(page.locator('.picks')).toBeHidden()
    await middleOf(page, '.split')
    const s = await readSplit(page)
    expect(s.figures.every((f) => f.shown)).toBe(true)
    expect(s.figures.map((f) => f.text)).toHaveLength(8)
    const room = await page.evaluate(() => {
      const box = (el: Element) => el.getBoundingClientRect()
      return [...document.querySelectorAll('.half')].map((h) => {
        const tops = [...h.querySelectorAll('[data-col] b')].map(
          (b) => box(b).top,
        )
        const bottoms = [...h.querySelectorAll('[data-col] b')].map(
          (b) => box(b).bottom,
        )
        const key = box(document.querySelector('.stage--split > .key')!)
        return Math.max(...bottoms, key.bottom) - Math.min(...tops)
      })
    })
    for (const r of room) expect(r).toBeLessThanOrEqual(664)
  })

  test('works in a browser with no 3D and makes no data request', async ({
    playwright,
    baseURL,
  }) => {
    const browser = await playwright.chromium.launch({
      args: ['--disable-3d-apis'],
    })
    const page = await browser.newPage({ baseURL })
    const errors: string[] = []
    const seen: string[] = []
    page.on('pageerror', (e) => errors.push(e.message))
    page.on('request', (r) => seen.push(r.url()))
    await page.goto(URL)
    await settle(page)
    await inHold(page, 'split', 1)
    expect(problems(await readSplit(page))).toEqual([])
    await browser.close()
    expect(errors).toEqual([])
    expect(seen.filter((u) => /\.json(\?|$)/.test(u))).toEqual([])
  })
})

test.describe('scene 5: against doing nothing', () => {
  for (const [width, height] of SIZES)
    test(`is held at ${width}x${height}, and at every step the strategy's figures stand with QQQ's, the price-only note and the caveat`, async ({
      page,
    }) => {
      test.slow()
      await open(page, width, height)
      await expect(page.locator('[data-hold="split"].is-held')).toHaveCount(1)
      const sizes = new Set<string>()
      let shown = 0
      for (let i = 0; i <= 40; i++) {
        await inHold(page, 'split', i / 40)
        const s = await readSplit(page)
        expect(problems(s), `at ${i / 40}`).toEqual([])
        shown = Math.max(shown, s.figures.filter((f) => f.shown).length)
        for (const v of s.verdicts.filter((v) => v.shown)) {
          expect(v.whole, `verdict at ${i / 40}`).toBe(true)
          sizes.add(v.size)
        }
        const ask = await page
          .locator('.verdicts__ask')
          .evaluate((el) => getComputedStyle(el).visibility)
        if (i === 0) expect(ask).toBe('visible')
      }
      expect(shown).toBe(8)
      expect(sizes.size).toBe(1)
      const end = await readSplit(page)
      expect(end.verdicts.every((v) => v.shown && v.whole)).toBe(true)
      expect(end.figures.map((f) => f.text)).toHaveLength(8)
    })

  test('a return and its holding QQQ pair appear together, both ways, and going back undoes it', async ({
    page,
  }) => {
    await open(page, 390, 664)
    await inHold(page, 'split', 0.3)
    const mid = await readSplit(page)
    await inHold(page, 'split', 1)
    await inHold(page, 'split', 0.3)
    expect((await readSplit(page)).figures).toEqual(mid.figures)
    await inHold(page, 'split', 0)
    expect((await readSplit(page)).figures.some((f) => f.shown)).toBe(false)
  })

  test('the caveat is in view with every figure from the first table to the last year', async ({
    page,
  }) => {
    test.slow()
    for (const [w, h] of [
      [390, 664],
      [1280, 720],
    ] as const) {
      await open(page, w, h)
      const lost = await page.evaluate(async () => {
        const out: string[] = []
        const end = document.querySelector('#s6')!.getBoundingClientRect()
        const last = end.bottom + scrollY
        const first = document.querySelector('#s5')!.getBoundingClientRect()
        for (let y = first.top + scrollY; y <= last; y += 40) {
          scrollTo({ top: y, behavior: 'instant' })
          await new Promise(requestAnimationFrame)
          const cav = document.querySelector('.caveat')!.getBoundingClientRect()
          const fig = [
            ...document.querySelectorAll(
              '[data-col] b, .st--qqq td, .years b, .st--qqq tbody th',
            ),
          ].filter((el) => {
            const r = el.getBoundingClientRect()
            return (
              getComputedStyle(el).visibility === 'visible' &&
              r.bottom > 0 &&
              r.top < innerHeight &&
              el.getClientRects().length > 0
            )
          })
          if (fig.length && !(cav.top >= 0 && cav.bottom <= innerHeight + 1))
            out.push(`y=${y}`)
        }
        return out
      })
      expect(lost, `${w}`).toEqual([])
    }
  })
})

test.describe('scene 3: the day picker', () => {
  const state = (page: Page) =>
    page.evaluate(() => ({
      pressed: [...document.querySelectorAll('[data-pick]')].map((b) =>
        b.getAttribute('aria-pressed'),
      ),
      day: [...document.querySelectorAll('[data-day]')]
        .filter((d) => getComputedStyle(d).display !== 'none')
        .map((d) => (d as HTMLElement).dataset.day),
    }))

  test('is picked by click, and the picked day alone is on the court', async ({
    page,
  }) => {
    await open(page, 1280, 720)
    await inHold(page, 'day', 0.6)
    await expect(page.locator('.picks')).toBeVisible()
    expect(await state(page)).toEqual({
      pressed: ['true', 'false', 'false'],
      day: ['up'],
    })
    for (const [i, key] of ['up', 'down', 'none'].entries()) {
      await page.locator(`[data-pick="${key}"]`).click()
      const s = await state(page)
      expect(s.day).toEqual([key])
      expect(s.pressed.map((p) => p === 'true')).toEqual(
        [0, 1, 2].map((n) => n === i),
      )
    }
  })

  test('is picked by tap on a phone', async ({ browser }) => {
    const context = await browser.newContext({
      viewport: { width: 390, height: 664 },
      hasTouch: true,
      isMobile: true,
    })
    const page = await context.newPage()
    await page.goto(URL)
    await settle(page)
    await inHold(page, 'day', 0.6)
    await page.locator('[data-pick="down"]').tap()
    expect((await state(page)).day).toEqual(['down'])
    await page.locator('[data-pick="none"]').tap()
    expect((await state(page)).day).toEqual(['none'])
    await context.close()
  })

  test('is picked by the arrow keys, around the ends', async ({ page }) => {
    await open(page, 390, 664)
    await inHold(page, 'day', 0.6)
    await page.locator('[data-pick="up"]').focus()
    for (const [key, day] of [
      ['ArrowRight', 'down'],
      ['ArrowDown', 'none'],
      ['ArrowRight', 'up'],
      ['ArrowLeft', 'none'],
      ['ArrowUp', 'down'],
    ] as const) {
      await page.keyboard.press(key)
      expect((await state(page)).day, key).toEqual([day])
      await expect(page.locator(`[data-pick="${day}"]`)).toBeFocused()
    }
  })

  test('is held with every picker button and day line whole at every size', async ({
    page,
  }) => {
    for (const [w, h] of SIZES) {
      await open(page, w, h)
      await expect(page.locator('[data-hold].is-held')).toHaveCount(2)
      for (const p of [0, 0.5, 1]) {
        await inHold(page, 'day', p)
        const cut = await page.evaluate(() =>
          [
            ...document.querySelectorAll(
              '[data-pick], .day:not(.is-off) .day__cap, .day:not(.is-off) .axis',
            ),
          ]
            .filter((e) => e.getClientRects().length)
            .filter((e) => {
              const r = e.getBoundingClientRect()
              return r.top < 0 || r.bottom > innerHeight || r.right > innerWidth
            })
            .map((e) => e.textContent),
        )
        expect(cut, `${w}x${h} at ${p}`).toEqual([])
      }
    }
  })
})

test.describe('layout, text size and access', () => {
  test('no sideways scroll from 320 to 1920 wide, 540 included', async ({
    page,
  }) => {
    await page.goto(URL)
    for (const width of [320, 360, 390, 540, 768, 1024, 1280, 1920]) {
      await page.setViewportSize({ width, height: 800 })
      await settle(page)
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth - innerWidth,
        ),
        `${width}`,
      ).toBeLessThanOrEqual(0)
    }
  })

  for (const percent of [125, 150])
    for (const [w, h] of [
      [390, 664],
      [1280, 720],
    ] as const)
      test(`at ${percent}% text on ${w}x${h} the split is held whole or gives way whole`, async ({
        page,
      }) => {
        await setTextSize(page, percent)
        await open(page, w, h)
        const held = await page.locator('[data-hold="split"].is-held').count()
        if (held) {
          await inHold(page, 'split', 1)
          expect(problems(await readSplit(page))).toEqual([])
        }
        for (const p of held ? [0.5, 1] : [1]) {
          if (held) await inHold(page, 'split', p)
          else await middleOf(page, '.split')
          const wide = await page.evaluate(
            () =>
              [
                ...document.querySelectorAll(
                  '.verdicts p, .key, .half__n, .pair__n, [data-col] b',
                ),
              ].filter((e) => e.getBoundingClientRect().right > innerWidth + 1)
                .length,
          )
          expect(wide).toBe(0)
        }
        expect(
          await page.evaluate(
            () => document.documentElement.scrollWidth - innerWidth,
          ),
        ).toBeLessThanOrEqual(0)
      })

  for (const [w, h] of SIZES.slice(0, 7))
    test(`${w}x${h}, rounded letter widths: the split is still held and whole`, async ({
      page,
    }) => {
      test.skip(
        process.platform === 'linux',
        'Linux rounds letter widths by itself',
      )
      await page.addInitScript(() => {
        const sheet = new CSSStyleSheet()
        sheet.replaceSync(
          '.stage--split * { letter-spacing: 0.4px !important }',
        )
        document.adoptedStyleSheets = [sheet]
      })
      await open(page, w, h)
      await expect(page.locator('[data-hold="split"].is-held')).toHaveCount(1)
      for (const p of [0.5, 1]) {
        await inHold(page, 'split', p)
        expect(problems(await readSplit(page)), `${p}`).toEqual([])
      }
    })

  test('a reload in the middle of every scene comes back to the same place', async ({
    page,
  }) => {
    await open(page, 390, 664)
    for (const id of ['#s1', '#s2', '#s3', '#s4', '#s5', '#s6', '#s7']) {
      await middleOf(page, id)
      const before = await page.evaluate(() => scrollY)
      await page.reload()
      await settle(page)
      await page.waitForTimeout(300)
      const after = await page.evaluate(() => scrollY)
      expect(Math.abs(after - before), id).toBeLessThanOrEqual(8)
    }
    await inHold(page, 'split', 0.7)
    const before = await readSplit(page)
    await page.reload()
    await settle(page)
    await page.waitForTimeout(300)
    expect((await readSplit(page)).figures).toEqual(before.figures)
  })

  test('End, Home, anchors and going backwards land on finished, true scenes', async ({
    page,
  }) => {
    await open(page, 390, 664)
    await page.keyboard.press('End')
    await settle(page)
    await expect(page.locator('.menu__row--next')).toBeInViewport()
    await page.keyboard.press('Home')
    await settle(page)
    await expect.poll(() => page.evaluate(() => scrollY)).toBe(0)
    await page.goto(`${URL}#s5`)
    await settle(page)
    await expect(page.locator('#s5')).toBeInViewport()
    await inHold(page, 'split', 1)
    expect(problems(await readSplit(page))).toEqual([])
    for (const p of [0.8, 0.5, 0.2, 0]) await inHold(page, 'split', p)
    expect((await readSplit(page)).figures.some((f) => f.shown)).toBe(false)
    await inHold(page, 'day', 1)
    await inHold(page, 'day', 0)
    await expect(page.locator('[data-day="up"] [data-say]')).toHaveText(
      '30 minutes build the range',
    )
  })

  test('a motion preference changed before, during and after the scenes leaves a true frame, with Break down picked', async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await open(page, 390, 664)
    await expect(page.locator('.hold.is-held')).toHaveCount(0)
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await page.waitForTimeout(300)
    await settle(page)
    await expect(page.locator('.hold.is-held')).toHaveCount(2)

    await inHold(page, 'day', 0.6)
    await page.locator('[data-pick="down"]').click()
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.waitForTimeout(300)
    await expect(page.locator('.hold.is-held')).toHaveCount(0)
    await expect(page.locator('.picks')).toBeHidden()
    for (const day of await page.locator('[data-day]').all())
      await expect(day).toBeVisible()
    await expect(page.locator('[data-day="down"] [data-say]')).toHaveText(
      'Shorted below the range, stopped at the other side',
    )
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await page.waitForTimeout(300)
    await settle(page)
    await inHold(page, 'day', 0.6)
    await expect(page.locator('[data-pick="down"]')).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    await expect(page.locator('[data-day]:visible')).toHaveCount(1)
    await expect(page.locator('[data-day="down"]')).toBeVisible()

    await inHold(page, 'split', 0.4)
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.waitForTimeout(300)
    expect((await readSplit(page)).figures.every((f) => f.shown)).toBe(true)
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await page.waitForTimeout(300)
    await settle(page)
    await inHold(page, 'split', 1)
    expect(problems(await readSplit(page))).toEqual([])
    expect((await readSplit(page)).figures.every((f) => f.shown)).toBe(true)

    await middleOf(page, '#s7')
    for (const motion of ['reduce', 'no-preference'] as const) {
      await page.emulateMedia({ reducedMotion: motion })
      await page.waitForTimeout(300)
      await settle(page)
      await expect(page.locator('#s7')).toBeInViewport()
    }
  })

  test('axe finds nothing in the middle of any scene', async ({ page }) => {
    for (const [w, h] of [
      [390, 664],
      [1280, 720],
    ] as const) {
      await open(page, w, h)
      for (const id of ['#s1', '#s2', '#s4', '#s6', '#s7']) {
        await middleOf(page, id)
        const { violations } = await new AxeBuilder({ page }).analyze()
        expect(violations.map((v) => `${w} ${id} ${v.id}`)).toEqual([])
      }
      for (const [name, p] of [
        ['day', 0.2],
        ['day', 0.7],
        ['split', 0.3],
        ['split', 1],
      ] as const) {
        await inHold(page, name, p)
        const { violations } = await new AxeBuilder({ page }).analyze()
        expect(violations.map((v) => `${w} ${name} ${p} ${v.id}`)).toEqual([])
      }
    }
  })

  for (const [w, h] of [
    [390, 664],
    [1280, 720],
  ] as const)
    test(`text is 4.5:1 and drawn lines 3:1 against the pixels around them in a scroll sweep at ${w}x${h}`, async ({
      page,
    }) => {
      test.setTimeout(180_000)
      await open(page, w, h)
      const spots: [string, () => Promise<void>][] = [
        ...[0, 0.15, 0.3, 0.5, 0.7, 0.9, 1].map(
          (p): [string, () => Promise<void>] => [
            `day ${p}`,
            () => inHold(page, 'day', p),
          ],
        ),
        ...[0, 0.1, 0.3, 0.5, 0.7, 0.85, 1].map(
          (p): [string, () => Promise<void>] => [
            `split ${p}`,
            () => inHold(page, 'split', p),
          ],
        ),
        ...['#s1', '#s2', '#s4', '.notes', '#s6', '#s7'].map(
          (s): [string, () => Promise<void>] => [s, () => middleOf(page, s)],
        ),
      ]
      const low: string[] = []
      let read = { text: 0, lines: 0 }
      for (const [where, go] of spots) {
        await go()
        await page.waitForTimeout(/day|split/.test(where) ? 150 : 2500)
        await readPixels(page, 'drawn')
        const glyphs = await page.addStyleTag({
          content:
            '* { -webkit-text-fill-color: transparent !important; text-decoration-color: transparent !important }',
        })
        await readPixels(page, 'ground')
        await glyphs.evaluate((el) => (el as Element).remove())
        const found = await lowContrast(page)
        const drawn = await drawnLines(page)
        low.push(...found.low.map((l) => `${where}: ${l}`))
        low.push(...drawn.low.map((l) => `${where}: ${l}`))
        read = { text: read.text + found.text, lines: read.lines + drawn.seen }
      }
      expect(read.text).toBeGreaterThan(100)
      expect(read.lines).toBeGreaterThan(30)
      expect(low).toEqual([])
    })

  for (const [w, h] of [
    [390, 664],
    [1280, 720],
  ] as const)
    test(`focus never lands under the sticky caveat at ${w}x${h}`, async ({
      page,
    }) => {
      await open(page, w, h)
      await page.locator('.top a').focus()
      let seen = 0
      for (let i = 0; i < 40; i++) {
        await page.keyboard.press('Tab')
        await settle(page)
        const at = await page.evaluate(() => {
          const el = document.activeElement as HTMLElement
          if (!el || !el.closest('main')) return null
          const cav = document.querySelector('.caveat')!.getBoundingClientRect()
          const r = el.getBoundingClientRect()
          return {
            name: el.textContent!.trim().slice(0, 30),
            top: r.top,
            bottom: r.bottom,
            cavTop: cav.bottom > 0 && cav.top < innerHeight ? cav.top : 1e9,
            region: el.matches('[role="region"]'),
          }
        })
        if (!at) continue
        seen++
        expect(at.top, at.name).toBeGreaterThanOrEqual(0)
        if (at.region) expect(at.top, at.name).toBeLessThan(at.cavTop)
        else expect(at.bottom, at.name).toBeLessThanOrEqual(at.cavTop + 1)
      }
      expect(seen).toBeGreaterThan(5)
    })

  test('no layout shift while loading and scrolling the page', async ({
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
    await open(page, 390, 664)
    for (let y = 0; y < 12000; y += 600) {
      await page.evaluate((t) => scrollTo({ top: t, behavior: 'instant' }), y)
      await page.waitForTimeout(40)
    }
    expect(
      await page.evaluate(() => (window as unknown as { shift: number }).shift),
    ).toBeLessThan(0.01)
  })
})

test.describe('review round 1', () => {
  test('the picker and the days are named Break up, Break down and No break', async ({
    page,
  }) => {
    await page.goto(URL)
    await expect(page.locator('[data-pick]')).toHaveText([
      'Break up',
      'Break down',
      'No break',
    ])
    await expect(page.locator('.day__name')).toHaveText([
      'Break up',
      'Break down',
      'No break',
    ])
    expect(await page.locator('main').innerHTML()).not.toMatch(
      /\b(up|down) day/i,
    )
  })

  for (const percent of [125, 150])
    for (const [w, h] of [
      [390, 664],
      [1280, 720],
    ] as const)
      test(`at ${percent}% text on ${w}x${h} no label of the day runs past the chalk or off its line`, async ({
        page,
      }) => {
        await setTextSize(page, percent)
        await open(page, w, h)
        const held = await page.locator('[data-hold="day"].is-held').count()
        for (const key of ['up', 'down', 'none'] as const) {
          for (const p of held ? [0.35, 0.6, 1] : [1]) {
            if (held) {
              await inHold(page, 'day', p)
              await page.locator(`[data-pick="${key}"]`).click()
            } else await middleOf(page, `[data-day="${key}"] .court`)
            const bad = await page.evaluate((k) => {
              const day = document.querySelector(`[data-day="${k}"]`)!
              const court = day.querySelector('.court')!.getBoundingClientRect()
              const out: string[] = []
              for (const n of day.querySelectorAll<HTMLElement>(
                '[data-name="range"]',
              )) {
                if (getComputedStyle(n).visibility !== 'visible') continue
                const r = n.getBoundingClientRect()
                if (r.right > court.left + court.width * 0.33)
                  out.push(`${n.textContent} ends at ${r.right}`)
              }
              return out
            }, key)
            expect(bad, `${key} at ${p}`).toEqual([])
          }
        }
      })

  for (const width of [320, 360, 390, 540, 768, 1024, 1280, 1920])
    test(`at ${width} wide both zero lines and every bar share one scale, held and not`, async ({
      page,
    }) => {
      for (const calm of [false, true]) {
        await page.emulateMedia({
          reducedMotion: calm ? 'reduce' : 'no-preference',
        })
        await open(page, width, 800)
        if (
          !calm &&
          (await page.locator('[data-hold="split"].is-held').count())
        )
          await inHold(page, 'split', 1)
        else await middleOf(page, '.split')
        const m = await page.evaluate(() => {
          const bars = [...document.querySelectorAll('[data-col]')].map((c) => {
            const r = c.querySelector('i')!.getBoundingClientRect()
            const v = Math.abs(Number((c as HTMLElement).dataset.col))
            return {
              up: c.classList.contains('col--up'),
              half: c.closest('.half')!.className,
              top: r.top,
              bottom: r.bottom,
              scale: r.height / v,
            }
          })
          return bars
        })
        const zero = (half: string) =>
          m
            .filter((b) => b.half.includes(half))
            .map((b) => (b.up ? b.bottom : b.top))
        const zeros = [...zero('train'), ...zero('test')]
        expect(
          Math.max(...zeros) - Math.min(...zeros),
          `zero lines ${calm}`,
        ).toBeLessThanOrEqual(1.5)
        const scales = m.map((b) => b.scale)
        expect(
          (Math.max(...scales) - Math.min(...scales)) / Math.max(...scales),
          `scales ${calm}`,
        ).toBeLessThan(0.02)
      }
    })

  for (const width of [320, 360, 390, 540, 768, 1280])
    test(`at ${width} wide 15:55 ET stays at the right, by its line, on all three days`, async ({
      page,
    }) => {
      await page.emulateMedia({ reducedMotion: 'reduce' })
      await open(page, width, 800)
      for (const day of await page.locator('[data-day]').all()) {
        const [court, out] = await Promise.all([
          day.locator('.court').boundingBox(),
          day.locator('[data-out]').boundingBox(),
        ])
        const line = court!.x + court!.width * 0.95
        expect(out!.x).toBeGreaterThan(court!.x + court!.width / 2)
        expect(Math.abs(out!.x + out!.width - line)).toBeLessThanOrEqual(40)
      }
    })
})
