import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { projects } from '../src/content/projects'
import { readPixels, worstChange } from './read-pixels'

const URL = '/work/prop-firm-research'
const CAVEAT = 'Backtests are not a promise of future results.'
const COUNTS = ['96', '88', '15', '3', '2', '0']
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
const project = projects.find((p) => p.slug === 'prop-firm-research')!

const inHold = (page: Page, share: number) =>
  page.evaluate((p) => {
    const hold = document.querySelector<HTMLElement>('[data-hold]')!
    const stage = document.querySelector<HTMLElement>('[data-stage]')!
    const top = hold.getBoundingClientRect().top + scrollY
    scrollTo({
      top: top + p * (hold.offsetHeight - stage.offsetHeight),
      behavior: 'instant',
    })
  }, share)

const shareOf = (step: number) =>
  step === 0 ? 0 : (step - 1 + 0.1 + 0.35) / 5.65

const count = (page: Page) => page.locator('[data-step].is-on b')

async function open(page: Page, width: number, height: number) {
  await page.setViewportSize({ width, height })
  await page.goto(URL)
  await page.evaluate(() => document.fonts.ready)
  await expect(page.locator('[data-hold]')).toHaveClass(/is-held/)
}

test('has its title, canonical and description, and no console errors', async ({
  page,
}) => {
  const problems: string[] = []
  page.on('console', (m) => {
    if (m.type() === 'error') problems.push(m.text())
  })
  page.on('pageerror', (e) => problems.push(e.message))
  await page.goto(URL)
  await expect(page.locator('h1')).toHaveText(project.title)
  await expect(page).toHaveTitle(`${project.title} — Voon Shao Zhe`)
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
    'href',
    /\/work\/prop-firm-research$/,
  )
  await expect(page.locator('meta[name="description"]')).toHaveAttribute(
    'content',
    project.tagline,
  )
  await expect(page.locator('header.top')).toContainText('Work 12 / 13')
  await expect(page.locator('.verdict')).toHaveText('Closed. Goal not reached.')
  await page.waitForLoadState('networkidle')
  await inHold(page, 1)
  expect(problems).toEqual([])
})

test('leads on to Cannon Critters', async ({ page }) => {
  await page.goto(URL)
  const next = page.locator('.menu__row--next')
  await expect(next).toHaveAttribute('href', '/work/cannon-critters')
  await expect(next).toContainText('Next · 13')
})

for (const width of [320, 390, 768, 1280, 1440]) {
  test(`nothing overflows sideways at ${width}px, with the caveat in view`, async ({
    page,
  }) => {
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
      await expect(page.getByText(CAVEAT)).toBeInViewport()
    }
  })
}

for (const [width, height] of SIZES) {
  test(`the hall counts down and runs backwards at ${width}x${height}`, async ({
    page,
  }) => {
    await open(page, width, height)
    for (const order of [
      [0, 1, 2, 3, 4, 5],
      [4, 3, 2, 1, 0],
    ]) {
      for (const step of order) {
        await inHold(page, shareOf(step))
        await expect(count(page)).toHaveText(COUNTS[step])
      }
    }
  })

  test(`30 px of scroll never changes a quarter of a window at ${width}x${height}`, async ({
    page,
  }) => {
    test.slow()
    await open(page, width, height)
    const at = async (share: number, by: number, name: string) => {
      await inHold(page, share)
      await page.evaluate((top) => scrollBy({ top, behavior: 'instant' }), by)
      await page.waitForTimeout(700)
      await readPixels(page, name)
    }
    let worst = 0
    const spread = Array.from({ length: 24 }, (_, i) => (i + 1) / 25)
    const flips = [0, 1, 2, 3, 4].map((k) => (k + 0.1 + 0.31) / 5.65)
    const stepAt = () => page.locator('[data-step].is-on').innerText()
    for (const share of flips) {
      await at(share, -15, 'before')
      const before = await stepAt()
      await at(share, 15, 'after')
      expect(await stepAt()).not.toBe(before)
      worst = Math.max(worst, await worstChange(page, 'before', 'after'))
    }
    for (const share of spread) {
      await at(share, -15, 'before')
      await at(share, 15, 'after')
      worst = Math.max(worst, await worstChange(page, 'before', 'after'))
    }
    expect(worst).toBeLessThan(0.25)
  })
}

const cut = (page: Page) =>
  page.evaluate(() => {
    const q = (s: string) => [...document.querySelectorAll<HTMLElement>(s)]
    const floor = q('[data-floor]')[0].getBoundingClientRect()
    const foot = q('.caveat')[0].getBoundingClientRect().top
    const words = q('[data-step].is-on > *')
    const stacked = floor.top > q('.steps')[0].getBoundingClientRect().top + 1
    const paid = q('.paid p')[0]
    const inFloor = [...q('[data-room], [data-bar] .bar__t'), paid]
    const spills = (el: HTMLElement) => {
      const box = el.getBoundingClientRect()
      return (
        el.scrollWidth > el.clientWidth + 1 ||
        box.left < -1 ||
        box.right > innerWidth + 1
      )
    }
    const inked = (el: HTMLElement) => {
      const box = el.getBoundingClientRect()
      const right = box.left + Math.max(box.width, el.scrollWidth)
      return { left: box.left, right, top: box.top, bottom: box.bottom }
    }
    const [figure, line] = words.map(inked)
    const onTop =
      figure.right > line.left + 1 &&
      figure.left < line.right - 1 &&
      figure.bottom > line.top + 1 &&
      figure.top < line.bottom - 1
    const bad = [
      ...words.filter((el) => {
        const box = inked(el)
        return (
          onTop ||
          box.left < -1 ||
          box.right > innerWidth + 1 ||
          box.top < -1 ||
          box.bottom > (stacked ? floor.top : foot) + 1
        )
      }),
      ...inFloor.filter((el) => {
        const box = el.getBoundingClientRect()
        return (
          spills(el) ||
          parseFloat(getComputedStyle(el).fontSize) < 12 ||
          (el !== paid && el.scrollHeight > el.clientHeight + 1) ||
          box.top < floor.top - 1 ||
          box.bottom > Math.min(floor.bottom, foot) + 1
        )
      }),
    ]
    return bad.map((el) => el.textContent!.trim())
  })

for (const [width, height] of HELD) {
  test(`with wider letters the hall is held and cuts nothing at ${width}x${height}`, async ({
    page,
  }) => {
    await page.addInitScript(() => {
      const sheet = new CSSStyleSheet()
      sheet.replaceSync('.stage * { letter-spacing: 0.4px !important }')
      document.adoptedStyleSheets = [sheet]
    })
    await open(page, width, height)
    for (let step = 0; step < COUNTS.length; step++) {
      await inHold(page, shareOf(step))
      await expect(count(page)).toHaveText(COUNTS[step])
      await expect(page.locator('[data-hold]')).toHaveClass(/is-held/)
      await expect.poll(() => cut(page)).toEqual([])
    }
  })
}

async function readsFinished(page: Page) {
  await expect(page.locator('[data-hold]')).not.toHaveClass(/is-held/)
  for (const part of await page
    .locator('main > section, [data-step], [data-bar], .paid')
    .all()) {
    await expect(part).toBeVisible()
    await expect(part).toHaveCSS('opacity', '1')
  }
  await expect(page.locator('[data-step] b')).toHaveText(COUNTS)
  await expect(page.getByText(CAVEAT)).toBeVisible()
}

test('a window too short for the hall shows it finished', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 300 })
  await page.goto(URL)
  await page.waitForLoadState('networkidle')
  await readsFinished(page)
})

test('shows the finished hall with reduced motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto(URL)
  await page.waitForLoadState('networkidle')
  await readsFinished(page)
})

test('shows the finished hall without JavaScript', async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false })
  const page = await context.newPage()
  await page.goto(URL)
  await readsFinished(page)
  await context.close()
})

test('has no axe violations', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto(URL)
  await page.waitForLoadState('networkidle')
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([])
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await expect(page.locator('[data-hold]')).toHaveClass(/is-held/)
  await inHold(page, 0.5)
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([])
})
