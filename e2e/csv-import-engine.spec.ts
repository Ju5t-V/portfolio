import { expect, test } from '@playwright/test'

test('the about card shows the import results still, not No signal', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/about')
  await page
    .locator('.home-work-list a[href="/work/csv-import-engine"]')
    .hover()
  const image = page.locator(
    '.home-board .home-media img[src*="import-results"]',
  )
  await expect(image).toHaveCount(1)
  expect(((await image.getAttribute('alt')) ?? '').trim()).not.toBe('')
})

test.describe('case study', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/work/csv-import-engine')
  })

  test('hero shows the import results still with alt text', async ({
    page,
  }) => {
    const hero = page.locator('.work-media img')
    await expect(hero).toBeVisible()
    await expect(hero).toHaveAttribute('src', /import-results/)
    expect(((await hero.getAttribute('alt')) ?? '').trim()).not.toBe('')
  })

  test('the import path diagram is named and has a text fallback', async ({
    page,
  }) => {
    const diagram = page.getByRole('img', { name: /CSV import path/i })
    await expect(diagram).toBeVisible()
    const figure = page.locator('figure').filter({ has: diagram })
    await expect(figure.getByRole('list')).toContainText('Reverb')
    await expect(figure.getByRole('list')).toContainText('checkpoint')
  })

  test('the mid-import still has alt text', async ({ page }) => {
    const still = page.locator('img[src*="import-processing"]')
    await expect(still).toHaveCount(1)
    expect(((await still.getAttribute('alt')) ?? '').trim()).not.toBe('')
  })

  test('every image has a size and loads', async ({ page }) => {
    const images = await page.locator('main img').all()
    expect(images.length).toBeGreaterThanOrEqual(2)
    for (const image of images) {
      await image.scrollIntoViewIfNeeded()
      await expect
        .poll(() => image.evaluate((i: HTMLImageElement) => i.naturalWidth))
        .toBeGreaterThan(0)
      const sized = await image.evaluate(
        (i: HTMLImageElement) =>
          (i.hasAttribute('width') && i.hasAttribute('height')) ||
          (i.dataset.nimg === 'fill' && !!i.closest('.work-media')),
      )
      expect(sized).toBe(true)
    }
  })
})
