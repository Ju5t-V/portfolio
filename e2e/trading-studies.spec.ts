import { expect, test } from '@playwright/test'
import crypto from '../src/content/studies/crypto-momentum.json'
import fib from '../src/content/studies/fibonacci-bos-indicator.json'
import qqq from '../src/content/studies/qqq-opening-range-breakout.json'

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
