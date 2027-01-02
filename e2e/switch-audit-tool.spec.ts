import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { projects } from '../src/content/projects'

const URL = '/work/switch-audit-tool'
const END = {
  switches: 27,
  rows: 551,
  errors: 2,
  unauthorized: 75,
  nosession: 75,
}
const project = projects.find((p) => p.slug === 'switch-audit-tool')!

const inHold = (page: Page, p: number) =>
  page.evaluate((share) => {
    const hold = document.querySelector<HTMLElement>('[data-hold]')!
    const stage = document.querySelector<HTMLElement>('[data-stage]')!
    const top = hold.getBoundingClientRect().top + scrollY
    scrollTo({
      top: top + share * (hold.offsetHeight - stage.offsetHeight),
      behavior: 'instant',
    })
  }, p)

const tally = (page: Page) =>
  page
    .locator('[data-n]')
    .evaluateAll((all) =>
      Object.fromEntries(
        all.map((el) => [
          (el as HTMLElement).dataset.n,
          Number(el.textContent),
        ]),
      ),
    )

const wide = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth)

test('has its title, canonical and description, and no console errors', async ({
  page,
}) => {
  const problems: string[] = []
  page.on('console', (m) => {
    if (m.type() === 'error') problems.push(m.text())
  })
  page.on('pageerror', (e) => problems.push(e.message))
  await page.goto(URL)
  await expect(page.locator('header.top')).toContainText('Work 11 / 13')
  await expect(page.locator('h1')).toHaveText(project.title)
  await expect(page).toHaveTitle(`${project.title} — Voon Shao Zhe`)
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
    'href',
    /\/work\/switch-audit-tool$/,
  )
  await expect(page.locator('meta[name="description"]')).toHaveAttribute(
    'content',
    project.tagline,
  )
  await page.waitForLoadState('networkidle')
  await inHold(page, 1)
  expect(problems).toEqual([])
})

test('leads on to the next project', async ({ page }) => {
  await page.goto(URL)
  const next = page.locator('.menu__row--next')
  await expect(next).toHaveAttribute('href', '/work/prop-firm-research')
  await expect(next).toContainText('Next · 12')
})

for (const width of [320, 390, 768, 1280, 1440]) {
  test(`nothing overflows sideways at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 })
    await page.goto(URL)
    await page.waitForLoadState('networkidle')
    for (let i = 0; i <= 10; i++) {
      await page.evaluate((share) => {
        const { scrollHeight } = document.documentElement
        scrollTo({ top: scrollHeight * share, behavior: 'instant' })
      }, i / 10)
      expect(await wide(page)).toBeLessThanOrEqual(width)
    }
  })
}

test('the scan ends on its figures and runs backwards', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.goto(URL)
  await expect(page.locator('[data-hold]')).toHaveClass(/is-held/)
  await inHold(page, 1)
  await expect.poll(() => tally(page)).toEqual(END)
  await inHold(page, 0.5)
  await expect.poll(async () => (await tally(page)).rows).toBeLessThan(END.rows)
  expect((await tally(page)).rows).toBeGreaterThan(0)
  const middle = await tally(page)
  await inHold(page, 0)
  await expect
    .poll(() => tally(page))
    .toEqual({
      switches: 0,
      rows: 0,
      errors: 0,
      unauthorized: 0,
      nosession: 0,
    })
  await inHold(page, 0.5)
  await expect.poll(() => tally(page)).toEqual(middle)
})

test('a quick action runs by keyboard: preview, cancel, apply, refused uplink', async ({
  page,
}) => {
  await page.goto(URL)
  const gate = page.locator('[data-gate]')
  const step = (name: string) => gate.locator(`[data-step="${name}"]`)
  const preview = gate.getByRole('button', { name: 'Preview VLAN 130' })
  await expect(step('preview')).toHaveClass(/is-shut/)
  await preview.focus()
  await page.keyboard.press('Enter')
  await expect(step('confirm')).not.toHaveClass(/is-shut/)
  await expect(gate.getByRole('button', { name: 'Cancel' })).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(gate.getByRole('status')).toHaveText('Cancelled. Nothing sent.')
  await expect(step('confirm')).toHaveClass(/is-shut/)
  await expect(preview).toBeFocused()

  await page.keyboard.press('Enter')
  await page.keyboard.press('Tab')
  await page.keyboard.press('Enter')
  await expect(step('result')).not.toHaveClass(/is-shut/)
  await expect(step('result')).toContainText('VLAN 130')
  await expect(gate.getByRole('button', { name: 'Start again' })).toBeFocused()

  await gate.locator('input[value="ok"]').focus()
  await page.keyboard.press('ArrowDown')
  await expect(step('preview')).toHaveClass(/is-shut/)
  await page.keyboard.press('Tab')
  await expect(preview).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(gate.locator('[data-refused]')).toBeVisible()
  await expect(gate.locator('[data-commands]')).toBeHidden()
  await expect(step('confirm')).toHaveClass(/is-shut/)
})

async function readsFinished(page: Page) {
  await expect(page.locator('[data-canvas]')).toBeHidden()
  await expect(page.locator('[data-view] img')).toBeVisible()
  expect(await tally(page)).toEqual(END)
  for (const line of await page.locator('[data-says] li').all()) {
    await expect(line).toBeVisible()
  }
  for (const body of await page.locator('[data-gate] .step__body').all()) {
    await expect(body).toBeVisible()
  }
  await expect(page.locator('.step.is-shut')).toHaveCount(0)
  for (const section of await page.locator('main > section').all()) {
    await expect(section).toBeVisible()
  }
}

test('shows the scan finished with reduced motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto(URL)
  await page.waitForLoadState('networkidle')
  await expect(page.locator('[data-canvas]')).toBeHidden()
  await expect(page.locator('[data-view] img')).toBeVisible()
  expect(await tally(page)).toEqual(END)
  for (const line of await page.locator('[data-says] li').all()) {
    await expect(line).toBeVisible()
  }
})

test('shows everything, the scan finished, without JavaScript', async ({
  browser,
}) => {
  const context = await browser.newContext({ javaScriptEnabled: false })
  const page = await context.newPage()
  await page.goto(URL)
  await readsFinished(page)
  await context.close()
})

test('every picture and drawing of the app says it is demo data', async ({
  page,
}) => {
  await page.goto(URL)
  const pictures = page.locator(
    'main :is(svg.plate, [data-view], [data-sheet], [data-gate], [data-pairs], img):not(.menu img, [data-view] img)',
  )
  await expect(pictures).toHaveCount(8)
  for (const picture of await pictures.all()) {
    const label = await picture.evaluate(
      (el) =>
        el
          .closest('figure, .stage, form, .wrap')
          ?.querySelector('.tape, .gate__note')?.textContent ?? '',
    )
    expect(label).toMatch(/demo data/i)
  }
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
