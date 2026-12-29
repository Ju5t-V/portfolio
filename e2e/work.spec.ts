import { expect, test } from '@playwright/test'

test('coding survival case study loads with an h1', async ({ page }) => {
  const res = await page.goto('/work/coding-survival')
  expect(res?.status()).toBe(200)
  await expect(page.locator('h1')).toHaveText('Coding Survival')
})

test('back link goes to the work section on home', async ({ page }) => {
  await page.goto('/work/coding-survival')
  const back = page.getByRole('link', { name: '← All work' })
  await expect(back).toHaveAttribute('href', '/#work')
  await back.click()
  await expect(page).toHaveURL(/\/#work$/)
})

test('unknown work slug returns a real 404 with the DNF page', async ({
  page,
}) => {
  const res = await page.goto('/work/does-not-exist')
  expect(res?.status()).toBe(404)
  await expect(page.locator('h1')).toHaveText('DNF')
  await expect(
    page.getByRole('link', { name: /back to the pits/i }),
  ).toHaveAttribute('href', '/')
})

test('malformed percent-encoding in a work slug is a 404, not a 500', async ({
  page,
}) => {
  const res = await page.goto('/work/%E0%A4%A')
  expect(res?.status()).toBe(404)
  await expect(page.locator('h1')).toHaveText('DNF')
})

test('every featured case study returns 200', async ({ request }) => {
  for (const slug of [
    'csv-import-engine',
    'xauusd-breakout-systems',
    'ag03mk2-deck-toggle',
    'pkr-uhf2w-radio',
    'onebar-gold-ea',
    'crypto-momentum',
    'qqq-opening-range-breakout',
    'fibonacci-bos-indicator',
    'blender-product-video',
    'mouse-shell',
    'switch-audit-tool',
    'prop-firm-research',
    'cannon-critters',
  ]) {
    expect((await request.get('/work/' + slug)).status()).toBe(200)
  }
})

test('removed project slugs return 404', async ({ request }) => {
  for (const slug of ['assetto-corsa-telemetry-rl', 'trading-survival-agent']) {
    expect((await request.get('/work/' + slug)).status()).toBe(404)
  }
})
