import { expect, test } from '@playwright/test'
import { rebuiltPages } from '../src/lib/rebuild'

for (const path of Object.values(rebuiltPages)) {
  test(`${path} is its rebuilt page, not the old layout`, async ({ page }) => {
    await page.goto(path)
    await expect(page.locator('h1')).toBeVisible()
    await expect(page.locator('.work-body, .work-diagram')).toHaveCount(0)
  })
}
