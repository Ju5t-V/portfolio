import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { projects } from '../src/content/projects'
import { readPixels, worstChange } from './read-pixels'
import { setTextSize } from './read-scenes'

const URL = '/work/cannon-critters'
const SIZES = [
  [390, 844],
  [1280, 800],
  [1440, 900],
] as const
const HELD = [
  [375, 548],
  [360, 560],
  [360, 640],
  [360, 800],
  [375, 667],
  [390, 664],
  [393, 659],
  [412, 730],
  [390, 844],
  [430, 932],
  [1280, 720],
  [1280, 800],
  [1440, 900],
] as const
const FIRE = 0.2
const LAND = 0.62
const KEEP = 0.84
const PUFFS = Array.from({ length: 13 }, (_, i) => (i + 1) / 15)
const SWITCHES = [
  FIRE,
  LAND,
  KEEP,
  ...PUFFS.map((at) => FIRE + (at + 0.05) * (LAND - FIRE)),
]
const project = projects.find((p) => p.slug === 'cannon-critters')!

const inHold = (page: Page, share: number, by = 0) =>
  page.evaluate(
    ([p, px]) => {
      const hold = document.querySelector<HTMLElement>('[data-hold]')!
      const stage = document.querySelector<HTMLElement>('[data-stage]')!
      const top = hold.getBoundingClientRect().top + scrollY
      scrollTo({
        top: top + p * (hold.offsetHeight - stage.offsetHeight) + px,
        behavior: 'instant',
      })
    },
    [share, by],
  )

async function open(page: Page, width: number, height: number) {
  await page.setViewportSize({ width, height })
  await page.goto(URL)
  await page.evaluate(() => document.fonts.ready)
  await expect(page.locator('[data-hold]')).toHaveClass(/is-held/)
  await page.waitForFunction(() => 'ScrollTrigger' in window)
}

test('loads with no console or CSP error and says what it is', async ({
  page,
}) => {
  const problems: string[] = []
  page.on('console', (m) => {
    if (m.type() === 'error') problems.push(m.text())
  })
  page.on('pageerror', (e) => problems.push(e.message))
  await page.addInitScript(() => {
    addEventListener('securitypolicyviolation', (e) =>
      console.error(`CSP ${e.violatedDirective} ${e.blockedURI}`),
    )
  })
  await page.goto(URL)
  await page.waitForLoadState('networkidle')
  await expect(page.locator('h1')).toHaveText(project.title)
  await expect(page).toHaveTitle(`${project.title} — Voon Shao Zhe`)
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
    'href',
    /\/work\/cannon-critters$/,
  )
  await expect(page.locator('meta[name="description"]')).toHaveAttribute(
    'content',
    project.tagline,
  )
  await expect(page.locator('header.top')).toContainText('Work 13 / 13')
  await expect(
    page.getByText('not finished and not published'),
  ).toBeInViewport()
  await expect(page.getByText('in progress', { exact: true })).toBeInViewport()
  await expect(page.getByText('ideas and decisions')).toHaveCount(1)
  for (const name of ['Not proven yet', 'Not built yet']) {
    await expect(page.getByRole('heading', { name })).toHaveCount(1)
  }
  for (const share of [0.1, 0.4, 0.7, 1]) {
    await inHold(page, share)
    await page.waitForTimeout(600)
  }
  expect(problems).toEqual([])
})

test('wraps to the first project', async ({ page }) => {
  await page.goto(URL)
  const next = page.locator('.menu__row--next')
  await expect(next).toHaveAttribute('href', '/work/pkr-uhf2w-radio')
  await expect(next).toContainText('Next · 01')
})

for (const width of [320, 390, 768, 1280, 1440]) {
  test(`nothing overflows sideways at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 })
    await page.goto(URL)
    await page.waitForLoadState('networkidle')
    for (let i = 0; i <= 20; i++) {
      await page.evaluate((share) => {
        const { scrollHeight } = document.documentElement
        scrollTo({ top: scrollHeight * share, behavior: 'instant' })
      }, i / 20)
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBeLessThanOrEqual(width)
    }
  })
}

for (const [width, height] of [
  [768, 1024],
  [1024, 768],
  [1280, 800],
  [1440, 900],
  [1920, 1080],
  [2560, 1440],
] as const) {
  test(`the critter flies clear of the title at ${width}x${height}`, async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.setViewportSize({ width, height })
    await page.goto(URL)
    await page.evaluate(() => document.fonts.ready)
    await page.waitForLoadState('networkidle')
    const covered = await page.evaluate(() => {
      const clearCorner = innerWidth * 0.012
      const spaceAroundLetter = 0.12
      const title = document.querySelector('.hero__title')!.firstChild!
      const c = document
        .querySelector('.shot__critter')!
        .getBoundingClientRect()
      return [...title.textContent!].flatMap((letter, i) => {
        const range = document.createRange()
        range.setStart(title, i)
        range.setEnd(title, i + 1)
        const r = range.getBoundingClientRect()
        const x = Math.min(c.right, r.right) - Math.max(c.left, r.left)
        const y = Math.min(c.bottom, r.bottom) - Math.max(c.top, r.top)
        return x > clearCorner && y > r.height * spaceAroundLetter
          ? [letter]
          : []
      })
    })
    expect(covered).toEqual([])
  })
}

const scene = (page: Page) =>
  page.evaluate(() => {
    const q = (s: string) => document.querySelector<HTMLElement>(s)!
    const seen = (s: string) =>
      q(s).checkVisibility({ opacityProperty: true, visibilityProperty: true })
    return {
      now: q('.moments .is-now h3').textContent,
      flyer: seen('.flyer'),
      caught: seen('.catch'),
      kept: seen('.kept img'),
      puffs: document.querySelectorAll('.puff.is-on').length,
      ringOff: Number(q('.ring').style.getPropertyValue('--off')),
    }
  })
const flyerLeft = (page: Page) =>
  page
    .locator('.flyer')
    .evaluate((el) => Math.round(el.getBoundingClientRect().left))

for (const [width, height] of SIZES) {
  test(`the shot flies, lands, is kept and runs backwards at ${width}x${height}`, async ({
    page,
  }) => {
    const none = { flyer: false, caught: false, kept: false }
    const AT = [
      [0, { ...none, now: 'Aim', puffs: 0, ringOff: 1 }],
      [0.18, { ...none, now: 'Aim', puffs: 0, ringOff: 0 }],
      [0.3, { ...none, now: 'Fire', flyer: true, puffs: 2, ringOff: 0 }],
      [0.5, { ...none, now: 'Fire', flyer: true, puffs: 9, ringOff: 0 }],
      [
        0.7,
        {
          now: 'Land',
          flyer: true,
          caught: true,
          kept: false,
          puffs: 13,
          ringOff: 0,
        },
      ],
      [
        0.9,
        {
          now: 'Keep',
          flyer: false,
          caught: true,
          kept: true,
          puffs: 13,
          ringOff: 0,
        },
      ],
    ] as const
    await open(page, width, height)
    const lefts: Record<number, number> = {}
    for (const [share, expected] of [...AT, ...[...AT].reverse()]) {
      await inHold(page, share)
      await expect
        .poll(() => scene(page), { message: `at ${share}` })
        .toEqual(expected)
      await page.waitForTimeout(500)
      const left = await flyerLeft(page)
      expect(Math.abs(left - (lefts[share] ??= left))).toBeLessThanOrEqual(1)
    }
    expect(Math.abs(lefts[0.5] - lefts[0.3])).toBeGreaterThan(width * 0.05)
  })
}

const readerAt = (page: Page) =>
  page.evaluate(() => {
    const section = [
      ...document.querySelectorAll<HTMLElement>('main > section'),
    ].findLast((s) => s.getBoundingClientRect().top <= innerHeight / 2)!
    const { top, height } = section.getBoundingClientRect()
    return { id: section.dataset.scene, at: (innerHeight / 2 - top) / height }
  })

test('keeps the reader in place on a new width', async ({ page }) => {
  for (const id of ['flight', 'collection', 'unfinished']) {
    await open(page, 1280, 800)
    await page.locator(`[data-scene="${id}"]`).evaluate((el) => {
      const { top, height } = el.getBoundingClientRect()
      scrollTo({
        top: scrollY + top + height * 0.7 - innerHeight / 2,
        behavior: 'instant',
      })
    })
    await page.waitForTimeout(600)
    const before = await readerAt(page)
    expect(before.id).toBe(id)
    await page.setViewportSize({ width: 390, height: 800 })
    await page.waitForTimeout(700)
    const after = await readerAt(page)
    expect(after.id).toBe(id)
    expect(Math.abs(after.at - before.at), id).toBeLessThan(0.02)
  }
})

test('a reload or a trip back keeps the reader in place', async ({ page }) => {
  for (const [width, height] of SIZES) {
    await open(page, width, height)
    for (const id of ['flight', 'collection']) {
      await page.locator(`[data-scene="${id}"]`).evaluate((el) => {
        const { top, height } = el.getBoundingClientRect()
        scrollTo({
          top: scrollY + top + height * 0.7 - innerHeight / 2,
          behavior: 'instant',
        })
      })
      await page.waitForTimeout(600)
      const before = await readerAt(page)
      if (id === 'flight') await page.reload()
      else {
        await page.goto('/how-i-work')
        await page.goBack()
      }
      await page.waitForFunction(() => 'ScrollTrigger' in window)
      await page.waitForTimeout(600)
      const after = await readerAt(page)
      expect(after.id).toBe(id)
      expect(Math.abs(after.at - before.at), `${id} ${width}`).toBeLessThan(
        0.02,
      )
    }
  }
})

test('the shot still follows the scroll when GSAP never arrives', async ({
  page,
}) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.route('**/gsap*.js', (r) => r.abort())
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto(URL)
  await expect(page.locator('[data-hold]')).toHaveClass(/is-held/)
  await expect(page.locator('#flight-title')).toHaveCSS(
    'font-family',
    /^\W?Archivo/,
  )
  await inHold(page, 0.7)
  await expect
    .poll(() => scene(page))
    .toMatchObject({ now: 'Land', caught: true })
  await inHold(page, 0.9)
  await expect
    .poll(() => scene(page))
    .toMatchObject({ now: 'Keep', kept: true })
  await page.locator('.crew img').last().scrollIntoViewIfNeeded()
  await expect(page.locator('.crew img').last()).toHaveCSS('opacity', '1')
  expect(errors).toEqual([])
})

const cut = (page: Page) =>
  page.evaluate(() => {
    const q = (s: string) => [...document.querySelectorAll<HTMLElement>(s)]
    const sky = q('.sky')[0].getBoundingClientRect()
    const shown = (el: HTMLElement) =>
      el.checkVisibility({ opacityProperty: true, visibilityProperty: true })
    const outside = (el: HTMLElement, box: DOMRect) => {
      const r = el.getBoundingClientRect()
      return (
        r.left < box.left - 1 ||
        r.right > box.right + 1 ||
        r.top < box.top - 1 ||
        r.bottom > box.bottom + 1
      )
    }
    const screen = new DOMRect(0, 0, innerWidth, innerHeight)
    const words = q(
      '.stage .line span, .stage .title, .moments h3, .moments p, .catch > *',
    ).filter(shown)
    const things = q(
      '.sky :is(.flyer, .gun, .ring, .nest, .kept img, .catch)',
    ).filter(shown)
    return [
      ...words.filter(
        (el) => outside(el, screen) || el.scrollWidth > el.clientWidth + 1,
      ),
      ...things.filter((el) => outside(el, sky)),
    ].map((el) => el.className || el.textContent!.trim())
  })

for (const [width, height] of HELD) {
  test(`with wider letters the shot is held and cuts nothing at ${width}x${height}`, async ({
    page,
  }) => {
    await page.addInitScript(() => {
      const sheet = new CSSStyleSheet()
      sheet.replaceSync('.stage * { letter-spacing: 0.4px !important }')
      document.adoptedStyleSheets = [sheet]
    })
    await open(page, width, height)
    for (const share of [0.02, 0.17, 0.3, 0.45, 0.64, 0.86, 1]) {
      await inHold(page, share)
      await page.waitForTimeout(700)
      await expect(page.locator('[data-hold]')).toHaveClass(/is-held/)
      expect(await cut(page), `at ${share}`).toEqual([])
    }
  })
}

for (const [width, height] of SIZES) {
  test(`30 px of scroll in the held shot changes under a quarter of a window at ${width}x${height}`, async ({
    page,
  }) => {
    test.setTimeout(180_000)
    await open(page, width, height)
    const grid = Array.from({ length: 24 }, (_, i) => (i + 1) / 25)
    let [worst, where] = [0, 0]
    for (const share of [...SWITCHES, ...grid]) {
      for (const [by, name] of [
        [-15, 'before'],
        [15, 'after'],
      ] as const) {
        await inHold(page, share, by)
        await page.waitForTimeout(800)
        await readPixels(page, name)
      }
      const change = await worstChange(page, 'before', 'after')
      if (change > worst) [worst, where] = [change, share]
    }
    const found = `worst ${(worst * 100).toFixed(1)}% at share ${where.toFixed(3)}`
    test.info().annotations.push({ type: 'motion', description: found })
    console.log(`${width}x${height} ${found}`)
    expect(worst, found).toBeLessThan(0.25)
  })
}

async function readsFinished(page: Page) {
  await expect(page.locator('[data-hold]')).not.toHaveClass(/is-held/)
  for (const part of await page
    .locator(
      'main > section, .moments li, .kept, .catch, .puff, .flyer, .crit, .gates li',
    )
    .all()) {
    await expect(part).toBeVisible()
    await expect(part).toHaveCSS('opacity', '1')
  }
}

test('a window too short for the shot shows it finished, a taller one holds it again', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 300 })
  await page.goto(URL)
  await page.waitForLoadState('networkidle')
  await readsFinished(page)
  await page.setViewportSize({ width: 390, height: 844 })
  await expect(page.locator('[data-hold]')).toHaveClass(/is-held/)
})

test('shows everything finished with reduced motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto(URL)
  await page.waitForLoadState('networkidle')
  await readsFinished(page)
})

test('shows everything finished without JavaScript', async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false })
  const page = await context.newPage()
  await page.goto(URL)
  await readsFinished(page)
  await context.close()
})

for (const [width, height] of SIZES) {
  test(`with text at 200% nothing is lost at ${width}x${height}`, async ({
    page,
  }) => {
    await setTextSize(page, 200)
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.setViewportSize({ width, height })
    await page.goto(URL)
    await page.evaluate(() => document.fonts.ready)
    await page.waitForLoadState('networkidle')
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width)
    const lost = await page.evaluate(() =>
      [
        ...document.querySelectorAll<HTMLElement>(
          'main :is(h1, h2, h3, h4, p, li, dt, dd, figcaption, time, span, b)',
        ),
      ]
        .filter((el) => !el.closest('.sr-only, [aria-hidden="true"]'))
        .filter((el) => {
          const r = el.getBoundingClientRect()
          return (
            r.width > 0 &&
            (r.left < -1 ||
              r.right > innerWidth + 1 ||
              (el.clientWidth > 0 && el.scrollWidth > el.clientWidth + 1))
          )
        })
        .map((el) => el.textContent!.trim().slice(0, 40)),
    )
    expect(lost).toEqual([])
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await page.waitForTimeout(500)
    if (await page.locator('[data-hold].is-held').count()) {
      for (const share of [0.02, 0.45, 0.86, 1]) {
        await inHold(page, share)
        await page.waitForTimeout(700)
        expect(await cut(page), `at ${share}`).toEqual([])
      }
    }
  })
}

test('has no axe violations', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto(URL)
  await page.waitForLoadState('networkidle')
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([])
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await expect(page.locator('[data-hold]')).toHaveClass(/is-held/)
  for (const [share, label] of [
    [0.5, '0'],
    [0.95, '1'],
  ] as const) {
    await inHold(page, share)
    await expect(page.locator('.catch')).toHaveCSS('opacity', label)
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([])
  }
})
