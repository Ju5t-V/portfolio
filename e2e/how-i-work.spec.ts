import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { readPixels, worstChange } from './read-pixels'

const URL = '/how-i-work'
const SIZES = [
  [390, 844],
  [1280, 800],
] as const
const PHONES = [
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

const inHold = async (page: Page, share: number) => {
  await page.evaluate((p) => {
    const hold = document.querySelector<HTMLElement>('[data-hold]')!
    const stage = document.querySelector<HTMLElement>('[data-stage]')!
    const top = hold.getBoundingClientRect().top + scrollY
    scrollTo({
      top: top + p * (hold.offsetHeight - stage.offsetHeight),
      behavior: 'instant',
    })
  }, share)
}

const scene = (page: Page) =>
  page.evaluate(() => ({
    cells: document.querySelectorAll('[data-cell].is-on').length,
    reasons: document.querySelectorAll('[data-why].is-on').length,
    tabs: document.querySelectorAll('[data-mover] i.is-on').length,
    ticket: document
      .querySelector<HTMLElement>('[data-mover]')!
      .style.transform.replace(/ rotate.*/, ''),
  }))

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
  await expect(page.locator('h1')).toHaveText('How I work with AI agents')
  await expect(page).toHaveTitle('How I work with AI agents — Voon Shao Zhe')
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
    'href',
    /\/how-i-work$/,
  )
  await expect(page.locator('meta[name="description"]')).toHaveAttribute(
    'content',
    /the proof decides/,
  )
  await page.waitForLoadState('networkidle')
  await inHold(page, 1)
  expect(problems).toEqual([])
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

for (const [width, height] of SIZES) {
  test(`the ticket is held, ends live and runs backwards at ${width}x${height}`, async ({
    page,
  }) => {
    await open(page, width, height)
    await inHold(page, 0.5)
    await expect.poll(async () => (await scene(page)).tabs).toBeGreaterThan(0)
    await page.waitForTimeout(600)
    const middle = await scene(page)
    await inHold(page, 1)
    await expect
      .poll(() => scene(page))
      .toMatchObject({
        cells: await page.locator('[data-cell]').count(),
        tabs: 3,
      })
    await expect(page.locator('.cell--live')).toBeInViewport()
    await expect(page.locator('.why--last')).toHaveCSS('opacity', '1')
    await inHold(page, 0)
    await expect
      .poll(() => scene(page))
      .toMatchObject({ cells: 0, reasons: 0, tabs: 0 })
    await inHold(page, 0.5)
    await expect.poll(() => scene(page)).toEqual(middle)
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
    for (let i = 1; i < 25; i++) {
      await at(i / 25, -15, 'before')
      await at(i / 25, 15, 'after')
      worst = Math.max(worst, await worstChange(page, 'before', 'after'))
    }
    expect(worst).toBeLessThan(0.25)
  })
}

async function readsFinished(page: Page) {
  for (const section of await page.locator('main > section').all()) {
    await expect(section).toBeVisible()
  }
  for (const part of await page
    .locator('[data-cell] > :not(.sr-only, .more), [data-why]')
    .all()) {
    await expect(part).toBeVisible()
    await expect(part).toHaveCSS('opacity', '1')
  }
  await expect(page.locator('[data-hold]')).not.toHaveClass(/is-held/)
  await expect(page.locator('[data-mover]')).toBeHidden()
}

for (const [width, height] of [...PHONES, [1280, 720], [1280, 800]] as const) {
  test(`the board is held at ${width}x${height}`, async ({ page }) => {
    await open(page, width, height)
  })

  test(`with wider letters the board is held and cuts nothing at ${width}x${height}`, async ({
    page,
  }) => {
    await page.addInitScript(() => {
      const sheet = new CSSStyleSheet()
      sheet.replaceSync('.stage * { letter-spacing: 0.4px !important }')
      document.adoptedStyleSheets = [sheet]
    })
    await open(page, width, height)
    await inHold(page, 1)
    await expect.poll(async () => (await scene(page)).tabs).toBe(3)
    const cut = () =>
      page
        .locator('.board :is([data-cell], .gates p, .why)')
        .evaluateAll((all) =>
          all
            .filter((el) => {
              const box = el.getBoundingClientRect()
              return (
                box.width > 0 &&
                (el.scrollWidth > el.clientWidth + 1 ||
                  box.right > innerWidth ||
                  box.bottom > innerHeight + 1)
              )
            })
            .map((el) => el.textContent!.trim()),
        )
    await expect.poll(cut).toEqual([])
  })
}

test('a window too short for the board shows it finished', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 400 })
  await page.goto(URL)
  await page.waitForLoadState('networkidle')
  await readsFinished(page)
})

test('shows the finished board with reduced motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto(URL)
  await page.waitForLoadState('networkidle')
  await readsFinished(page)
})

test('shows the finished board without JavaScript', async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false })
  const page = await context.newPage()
  await page.goto(URL)
  await readsFinished(page)
  await context.close()
})

test('has no axe violations, calm or moving', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto(URL)
  await page.waitForLoadState('networkidle')
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([])
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await expect(page.locator('[data-hold]')).toHaveClass(/is-held/)
  await inHold(page, 0.5)
  await page.waitForTimeout(600)
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([])
})

test('every link on it resolves', async ({ page, request }) => {
  await page.goto(URL)
  const hrefs = await page
    .locator('a[href]')
    .evaluateAll((all) => all.map((a) => a.getAttribute('href')!))
  expect(hrefs.length).toBeGreaterThan(3)
  for (const href of hrefs) {
    const [path, hash] = href.split('#')
    const res = await request.get(path)
    expect(res.status(), href).toBe(200)
    if (hash) expect(await res.text()).toContain(`id="${hash}"`)
  }
})

for (const [width, height] of SIZES) {
  test(`the home page links reach it at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    for (const place of ['.chrome__br', '.work__hint', '.foot__row']) {
      await page.goto('/')
      await expect(page.locator('.loader')).toHaveCount(0)
      const link = page.locator(`${place} a[href="/how-i-work"]`)
      await link.scrollIntoViewIfNeeded()
      await link.click()
      await expect(page).toHaveURL(/\/how-i-work$/)
    }
  })
}

test('the about page links to it', async ({ page }) => {
  await page.goto('/about')
  await page.locator('#ai a[href="/how-i-work"]').click()
  await expect(page).toHaveURL(/\/how-i-work$/)
})
