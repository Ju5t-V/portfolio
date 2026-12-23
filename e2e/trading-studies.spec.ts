import { expect, test } from '@playwright/test'

for (const slug of [
  'xauusd-breakout-systems',
  'onebar-gold-ea',
  'crypto-momentum',
  'qqq-opening-range-breakout',
  'fibonacci-bos-indicator',
]) {
  test(`${slug} says that backtests promise nothing`, async ({ page }) => {
    await page.goto(`/work/${slug}`)
    const caveat = page.getByText(
      /Backtests are not a promise of future results/,
    )
    await caveat.last().scrollIntoViewIfNeeded()
    await expect(caveat.last()).toBeInViewport()
  })
}
