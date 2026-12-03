import { expect, test } from '@playwright/test'

const cases = [
  {
    slug: 'xauusd-breakout-systems',
    name: /GoldBreakoutEA trading day/i,
    steps: ['entry hour', 'OrderCalcProfit', 'previous day high', 'trail'],
  },
  {
    slug: 'ag03mk2-deck-toggle',
    name: /AG03MK2 toggle path/i,
    steps: ['AG03Toggle.exe', 'mutex', 'SysEx', 'acknowledg'],
  },
]

for (const { slug, name, steps } of cases) {
  test(`${slug} has a named diagram with a text fallback`, async ({
    page,
  }) => {
    await page.goto(`/work/${slug}`)
    const diagram = page.getByRole('img', { name })
    await expect(diagram).toBeVisible()
    const list = page
      .locator('figure')
      .filter({ has: diagram })
      .getByRole('list')
    for (const step of steps) await expect(list).toContainText(step)
  })
}
