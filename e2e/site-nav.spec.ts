import { expect, test } from '@playwright/test'
import { profile } from '../src/content/profile'

const sections = [
  ['Work', 'work'],
  ['AI', 'ai'],
  ['Timeline', 'timeline'],
  ['Contact', 'contact'],
] as const
const pinnedToThisRepo =
  /^https:\/\/github\.com\/Ju5t-V\/portfolio\/blob\/[0-9a-f]{40}\/.+#L\d+-L\d+$/

test('the hero line names AI agents and review', async ({ page }) => {
  await page.goto('/about')
  await expect(page.locator('.home-intro')).toHaveText(
    'CS graduate-to-be building software with AI agents, from game systems to trading engines, tested and reviewed before it ships.',
  )
})

test('a nav click still jumps when the motion code starts right after it', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 800 })
  let release = () => {}
  const clicked = new Promise<void>((resolve) => (release = resolve))
  let held = 0
  await page.route('**/_next/static/**/*.js', async (route) => {
    const response = await route.fetch()
    if ((await response.text()).includes('ScrollTrigger')) {
      held++
      await clicked
    }
    await route.fulfill({ response })
  })
  await page.goto('/about?skip', { waitUntil: 'commit' })
  await expect.poll(() => held).toBeGreaterThan(0)
  await page
    .getByRole('navigation', { name: 'Site' })
    .getByRole('link', { name: 'Work', exact: true })
    .click()
  release()
  await page.waitForTimeout(2000)
  await expect(page.locator('#work-title')).toBeInViewport()
})

for (const width of [375, 1440]) {
  test(`the site nav jumps to each section below the sticky bar at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 800 })
    await page.goto('/about?skip')
    const bar = page.locator('.site-bar')
    const nav = page.getByRole('navigation', { name: 'Site' })

    for (const link of await nav.getByRole('link').all()) {
      const box = await link.boundingBox()
      expect(box?.width).toBeGreaterThanOrEqual(44)
      expect(box?.height).toBeGreaterThanOrEqual(44)
    }

    for (const [name, id] of sections) {
      const link = nav.getByRole('link', { name, exact: true })
      await expect(link).toHaveAttribute('href', `#${id}`)
      await link.click()
      await expect(page).toHaveURL(new RegExp(`/about\\?skip#${id}$`))
      await expect(bar).toBeInViewport()
      const heading = page.locator(`#${id}-title`)
      await expect(heading).toBeInViewport()
      await expect
        .poll(async () => {
          const barBox = await bar.boundingBox()
          const headingBox = await heading.boundingBox()
          return (
            (headingBox?.y ?? 0) - ((barBox?.y ?? 0) + (barBox?.height ?? 0))
          )
        })
        .toBeGreaterThanOrEqual(0)
    }

    const github = profile.socials.find(({ id }) => id === 'github')
    await expect(nav.getByRole('link', { name: 'GitHub' })).toHaveAttribute(
      'href',
      github?.url ?? 'missing',
    )
    const documentWidth = await page
      .locator('html')
      .evaluate((root) => root.scrollWidth)
    expect(documentWidth).toBeLessThanOrEqual(width)
  })
}

test('case studies carry the same nav, pointing back to about sections', async ({
  page,
}) => {
  await page.goto('/work/fibonacci-bos-indicator')
  const nav = page.getByRole('navigation', { name: 'Site' })
  for (const [name, id] of sections) {
    await expect(nav.getByRole('link', { name, exact: true })).toHaveAttribute(
      'href',
      `/about#${id}`,
    )
  }
})

test('the case-study nav lands on its about section with full motion', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/work/fibonacci-bos-indicator')
  await page
    .getByRole('navigation', { name: 'Site' })
    .getByRole('link', { name: 'AI', exact: true })
    .click()
  await expect(page).toHaveURL(/\/about#ai$/)
  await page.waitForFunction(() => 'gsapVersions' in window)
  await page.evaluate(() => document.fonts.ready)
  await expect(page.locator('#ai-title')).toBeInViewport()
})

test('the sticky bar paints above content and nothing sticks under it', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/about?skip')
  await page.waitForFunction(() => 'gsapVersions' in window)
  const bar = page.locator('.site-bar')
  const barBottom = async () => {
    const box = await bar.boundingBox()
    return (box?.y ?? 0) + (box?.height ?? 0)
  }

  const media = page.locator('.home-board .home-media')
  await media.evaluate((element) =>
    window.scrollBy(0, element.getBoundingClientRect().top + 400),
  )
  const mediaTop = (await media.boundingBox())?.y ?? 0
  expect(mediaTop).toBeGreaterThanOrEqual(await barBottom())

  const node = page.locator('.home-circuit-track .home-node').first()
  await node.evaluate((element) =>
    window.scrollBy(0, element.getBoundingClientRect().top - 10),
  )
  const nodeBox = await node.boundingBox()
  const onTop = await page.evaluate(
    ([x, y]) => !!document.elementFromPoint(x, y)?.closest('.site-bar'),
    [(nodeBox?.x ?? 0) + (nodeBox?.width ?? 0) / 2, (nodeBox?.y ?? 0) + 4],
  )
  expect(onTop).toBe(true)
})

test('scrolling is native: smooth only for anchor jumps, never under reduced motion', async ({
  page,
}) => {
  const root = page.locator('html')
  await page.goto('/about?skip')
  await page.waitForFunction(() => 'gsapVersions' in window)
  await expect(root).toHaveCSS('scroll-behavior', 'auto')
  await page
    .getByRole('navigation', { name: 'Site' })
    .getByRole('link', { name: 'Work', exact: true })
    .focus()
  await expect(root).toHaveCSS('scroll-behavior', 'smooth')
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await expect(root).toHaveCSS('scroll-behavior', 'auto')
})

test('a deep link on load lands on its section with full motion', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/about?skip#ai')
  await page.waitForFunction(() => 'gsapVersions' in window)
  await page.evaluate(() => document.fonts.ready)
  await expect(page.locator('#ai-title')).toBeInViewport()
})

test('each AI principle links to the pinned file in this repo that enforces it', async ({
  page,
}) => {
  await page.goto('/about')
  const principles = page.locator('#ai .home-principles > li')
  await expect(principles).toHaveCount(3)
  for (const principle of await principles.all()) {
    await expect(principle.getByRole('link')).toHaveAttribute(
      'href',
      pinnedToThisRepo,
    )
  }
})
