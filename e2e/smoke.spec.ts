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
