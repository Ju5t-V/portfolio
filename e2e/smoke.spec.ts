import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'

test('home loads with an h1', async ({ page }) => {
  const res = await page.goto('/')
  expect(res?.ok()).toBe(true)
  await expect(page.locator('h1').first()).toBeVisible()
})

test('home has no serious or critical axe violations', async ({ page }) => {
  await page.goto('/')
  const { violations } = await new AxeBuilder({ page }).analyze()
  const bad = violations.filter(
    (v) => v.impact === 'serious' || v.impact === 'critical',
  )
  expect(bad, JSON.stringify(bad.map((v) => v.id))).toEqual([])
})
