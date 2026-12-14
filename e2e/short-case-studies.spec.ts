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
  {
    slug: 'pkr-uhf2w-radio',
    name: /PKR-UHF2W push-to-talk path/i,
    steps: ['permit', 'Q3', 'H/L', 'Release'],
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

test('the radio case study links its live board site and says it is not built yet', async ({
  page,
}) => {
  await page.goto('/work/pkr-uhf2w-radio')
  await expect(page.getByRole('link', { name: /Live demo/ })).toHaveAttribute(
    'href',
    'https://pkr-uhf2w.vercel.app',
  )
  await expect(
    page.locator('.work-media iframe[title*="3D model"]'),
  ).toHaveAttribute('src', 'https://pkr-uhf2w.vercel.app/?embed')
  await expect(page.locator('.work-body')).toContainText('no boards built yet')
})
