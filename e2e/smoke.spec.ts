import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'

for (const path of ['/', '/about']) {
  test(`${path} loads with an h1`, async ({ page }) => {
    const res = await page.goto(path)
    expect(res?.ok()).toBe(true)
    await expect(page.locator('h1').first()).toBeVisible()
  })
}

for (const path of [
  '/',
  '/about',
  '/work/coding-survival',
  '/work/pkr-uhf2w-radio',
  '/work/blender-product-video',
  '/work/mouse-shell',
  '/work/switch-audit-tool',
  '/work/prop-firm-research',
  '/work/cannon-critters',
  '/how-i-work',
]) {
  test(`${path} has no serious or critical axe violations`, async ({
    page,
  }) => {
    await page.goto(path)
    if (path === '/') await expect(page.locator('.loader')).toHaveCount(0)
    await page.waitForLoadState('networkidle')
    const { violations } = await new AxeBuilder({ page }).analyze()
    const bad = violations.filter(
      (v) => v.impact === 'serious' || v.impact === 'critical',
    )
    expect(bad, JSON.stringify(bad.map((v) => v.id))).toEqual([])
  })
}

test('on a phone every page has links and buttons big enough to tap', async ({
  page,
}) => {
  test.setTimeout(120_000)
  await page.setViewportSize({ width: 412, height: 823 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const xml = await (await page.request.get('/sitemap.xml')).text()
  const paths = [...xml.matchAll(/<loc>(.*?)<\/loc>/g)].map(
    ([, url]) => new URL(url).pathname,
  )
  expect(paths).toContain('/how-i-work')
  for (const path of paths) {
    await page.goto(path)
    await page.waitForLoadState('networkidle')
    await expect(page.locator('.loader')).toHaveCount(0)
    const { violations } = await new AxeBuilder({ page })
      .withRules('target-size')
      .analyze()
    const small = violations.flatMap((v) => v.nodes.map((n) => n.html))
    expect.soft(small, path).toEqual([])
  }
})
