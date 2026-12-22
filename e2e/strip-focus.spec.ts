import { expect, test, type Page } from '@playwright/test'

const pages = [
  { path: '/work/xauusd-breakout-systems', heading: 'years-title' },
  { path: '/work/csv-import-engine', heading: 'numbers-title' },
]
const sizes = [
  [390, 664],
  [390, 844],
  [640, 360],
  [844, 390],
  [960, 540],
  [1280, 720],
] as const

const settled = (page: Page) =>
  page.evaluate(async () => {
    for (let last = -1, same = 0; same < 4;) {
      await new Promise(requestAnimationFrame)
      same = scrollY === last ? same + 1 : 0
      last = scrollY
    }
  })

const stripEnd = (page: Page) =>
  page.evaluate(
    () =>
      document.querySelector('[data-strip]')!.getBoundingClientRect().bottom,
  )

for (const { path, heading } of pages) {
  for (const [width, height] of sizes) {
    test(`${path} ${width}x${height}: tabbing back never lands under the clock or status strip`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height })
      await page.goto(path)
      await page.evaluate(() => document.fonts.ready)
      await page.locator('main a').last().focus()
      await settled(page)
      let seen = 0
      for (let i = 0; i < 60; i++) {
        await page.keyboard.press('Shift+Tab')
        await settled(page)
        const at = await page.evaluate(() => {
          const el = document.activeElement
          if (!el || !el.closest('main')) return null
          if (el.closest('[data-strip]')) return null
          return {
            name: el.textContent!.trim().slice(0, 40),
            top: el.getBoundingClientRect().top,
            bottom: el.getBoundingClientRect().bottom,
            mayBeTallerThanScreen: el.matches('[role="region"]'),
            y: scrollY,
          }
        })
        if (!at) break
        seen++
        const end = await stripEnd(page)
        if (at.mayBeTallerThanScreen)
          expect(at.bottom, at.name).toBeGreaterThanOrEqual(end + 100)
        else if (at.y > 0) expect(at.top, at.name).toBeGreaterThanOrEqual(end)
      }
      expect(seen).toBeGreaterThan(1)
    })
  }

  test(`${path}: a link to a heading shows it below the strip`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 664 })
    await page.goto(`${path}#${heading}`)
    await page.evaluate(() => document.fonts.ready)
    await page.waitForTimeout(400)
    await settled(page)
    const top = await page
      .locator(`#${heading}`)
      .evaluate((el) => el.getBoundingClientRect().top)
    expect(top).toBeGreaterThanOrEqual(await stripEnd(page))
    expect(top).toBeLessThan(664)
  })
}
