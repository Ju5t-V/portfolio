import { expect, test } from '@playwright/test'
import { groupDigits } from '../src/components/work/backtest-format'
import crypto from '../src/content/studies/crypto-momentum.json'
import fib from '../src/content/studies/fibonacci-bos-indicator.json'
import onebar from '../src/content/studies/onebar-gold-ea.json'
import qqq from '../src/content/studies/qqq-opening-range-breakout.json'

test('OneBarGold shows its Strategy Tester report from the data', async ({
  page,
}) => {
  await page.goto('/work/onebar-gold-ea')
  const report = page.getByRole('region', { name: 'Strategy Tester report' })
  await expect(report).toContainText(onebar.quality)
  for (const key of [
    'Total Net Profit',
    'Profit Factor',
    'Total Trades',
  ] as const) {
    await expect(report.locator('.bt-tiles')).toContainText(
      groupDigits(onebar.figures[key]),
    )
  }
  await expect(
    report.getByRole('table', { name: 'Results by year' }).locator('tbody tr'),
  ).toHaveCount(onebar.years.length)
  await expect(
    page.getByRole('img', { name: 'OneBarGold trading day' }),
  ).toBeVisible()
})

const studies = [
  {
    slug: 'crypto-momentum',
    data: crypto,
    diagram: 'Cross-sectional momentum rebalance',
  },
  {
    slug: 'qqq-opening-range-breakout',
    data: qqq,
    diagram: 'QQQ opening range breakout trading day',
  },
  {
    slug: 'fibonacci-bos-indicator',
    data: fib,
    diagram: 'Fibonacci BOS Fast setup',
  },
]

for (const { slug, data, diagram } of studies) {
  test(`${slug} shows every tile and table row from its data`, async ({
    page,
  }) => {
    await page.goto(`/work/${slug}`)
    const region = page.getByRole('region', { name: data.label })
    await expect(region).toContainText(data.run)
    for (const tile of data.tiles) {
      await expect(region.locator('.bt-tiles')).toContainText(tile.value)
    }
    for (const table of data.tables) {
      await expect(
        region.getByRole('table', { name: table.caption }).locator('tbody tr'),
      ).toHaveCount(table.rows.length)
    }
    await expect(page.getByRole('img', { name: diagram })).toBeVisible()
  })
}

for (const slug of [
  'onebar-gold-ea',
  'crypto-momentum',
  'qqq-opening-range-breakout',
  'fibonacci-bos-indicator',
]) {
  test(`${slug} hero is its results still`, async ({ page }) => {
    await page.goto(`/work/${slug}`)
    await expect(page.locator('.work-media img')).toHaveAttribute(
      'src',
      new RegExp(`${slug}%2Fresults\\.webp`),
    )
  })
}
