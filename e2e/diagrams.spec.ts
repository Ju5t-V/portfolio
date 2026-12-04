import { expect, test } from '@playwright/test'

for (const slug of [
  'coding-survival',
  'csv-import-engine',
  'xauusd-breakout-systems',
  'ag03mk2-deck-toggle',
  'pkr-uhf2w-radio',
  'onebar-gold-ea',
  'crypto-momentum',
  'qqq-opening-range-breakout',
  'fibonacci-bos-indicator',
]) {
  test(`every ${slug} diagram label fits inside its box`, async ({ page }) => {
    await page.goto(`/work/${slug}`)
    const labels = await page.$$eval('.work-diagram', (svgs) =>
      svgs.flatMap((svg) =>
        [...svg.querySelectorAll('g')].map((g) => ({
          text: g.querySelector('text')?.textContent,
          fits:
            (g.querySelector('text')?.getComputedTextLength() ?? 0) + 16 <=
            Number(g.querySelector('rect')?.getAttribute('width')),
        })),
      ),
    )
    expect(labels.length).toBeGreaterThan(0)
    expect(labels.filter((l) => !l.fits).map((l) => l.text)).toEqual([])
  })
}
