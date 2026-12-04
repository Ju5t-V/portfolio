import { expect, test, type Page } from '@playwright/test'

const video = (page: Page) => page.locator('video')
const isPaused = (page: Page) =>
  video(page).evaluate((v: HTMLVideoElement) => v.paused)

test('the home card shows the question terminal still, not No signal', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/')
  const image = page.locator('.home-board .home-media img')
  await expect(image).toBeVisible()
  await expect(image).toHaveAttribute('src', /question-terminal/)
  expect(((await image.getAttribute('alt')) ?? '').trim()).not.toBe('')
})

test.describe('case study', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/work/coding-survival')
  })

  test('hero shows the question terminal still with alt text', async ({
    page,
  }) => {
    const hero = page.locator('.work-media img')
    await expect(hero).toBeVisible()
    await expect(hero).toHaveAttribute('src', /question-terminal/)
    expect(((await hero.getAttribute('alt')) ?? '').trim()).not.toBe('')
  })

  test('the AI pipeline diagram is named and has a text fallback', async ({
    page,
  }) => {
    const diagram = page.getByRole('img', {
      name: /Coding Survival AI pipeline/i,
    })
    await expect(diagram).toBeVisible()
    const figure = page.locator('figure').filter({ has: diagram })
    await expect(figure.getByRole('list')).toContainText('Gemini')
  })

  test('the review page still has alt text', async ({ page }) => {
    const still = page.locator('img[src*="review-page"]')
    await expect(still).toHaveCount(1)
    expect(((await still.getAttribute('alt')) ?? '').trim()).not.toBe('')
  })

  test('the skeleton loop is a muted looping poster-first video', async ({
    page,
  }) => {
    const clip = video(page)
    await expect(clip).toHaveCount(1)
    expect(await clip.evaluate((v: HTMLVideoElement) => v.muted)).toBe(true)
    await expect(clip).toHaveAttribute('playsinline', /.*/)
    await expect(clip).toHaveAttribute('loop', /.*/)
    await expect(clip).toHaveAttribute('controls', /.*/)
    await expect(clip.locator('source').first()).toHaveAttribute(
      'src',
      /\.mp4$/,
    )
    await expect(clip).toHaveAttribute('preload', 'none')
    await expect(clip).toHaveAttribute('poster', /skeleton-attack-poster/)
    await expect(clip.locator('source[src$=".webm"]')).toHaveCount(1)
    await expect(clip.locator('source[src$=".mp4"]')).toHaveCount(1)
  })

  test('every image has a size and loads without shifting layout', async ({
    page,
  }) => {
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

  test('the loop plays once scrolled into view', async ({ page }) => {
    await video(page).scrollIntoViewIfNeeded()
    await expect.poll(() => isPaused(page)).toBe(false)
  })
})

test.describe('reduced motion', () => {
  test.use({ reducedMotion: 'reduce' })

  test('the loop stays paused on its poster', async ({ page }) => {
    await page.goto('/work/coding-survival')
    await video(page).scrollIntoViewIfNeeded()
    await page.waitForTimeout(1000)
    expect(await isPaused(page)).toBe(true)
  })
})

for (const [width, height, textFirst] of [
  [375, 812, true],
  [1440, 900, false],
] as const) {
  test(`at ${width}px the ${textFirst ? 'problem section leads and the hero sits below the fold' : 'hero leads'}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height })
    await page.goto('/work/coding-survival')
    const problem = await page
      .getByRole('heading', { level: 2, name: 'Problem' })
      .boundingBox()
    const hero = await page.locator('.work-media').boundingBox()
    expect((problem?.y ?? 0) < (hero?.y ?? 0)).toBe(textFirst)
    if (textFirst) expect(hero?.y ?? 0).toBeGreaterThan(height)
  })
}

test('on phones every case study puts its hero right after the first section', async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 812 })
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
    await page.goto(`/work/${slug}`)
    const headings = page.locator('.work-body > h2')
    const first = await headings.nth(0).boundingBox()
    const second = await headings.nth(1).boundingBox()
    const hero = await page.locator('.work-media').boundingBox()
    expect(first?.y ?? 0, slug).toBeLessThan(hero?.y ?? 0)
    expect(hero?.y ?? 0, slug).toBeLessThan(second?.y ?? 0)
  }
})
