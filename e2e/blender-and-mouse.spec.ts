import { chromium, expect, test, type Page } from '@playwright/test'
import { projects } from '../src/content/projects'

const pages = [
  {
    slug: 'blender-product-video',
    next: '/work/mouse-shell',
    credit: 'Santeri Viinamäki',
  },
  {
    slug: 'mouse-shell',
    next: '/work/switch-audit-tool',
    credit: 'The Hummingbird by Penn15',
  },
]

for (const { slug, next, credit } of pages) {
  const project = projects.find((p) => p.slug === slug)!

  test.describe(slug, () => {
    test('has its title, canonical, JSON-LD and credit line', async ({
      page,
    }) => {
      await page.goto(`/work/${slug}`)
      await expect(page.locator('h1')).toHaveText(project.title)
      await expect(page).toHaveTitle(new RegExp(`^${project.title} — `))
      await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
        'href',
        new RegExp(`/work/${slug}$`),
      )
      const blocks = await page
        .locator('script[type="application/ld+json"]')
        .allTextContents()
      expect(blocks.map((b) => JSON.parse(b)['@type'])).toContain(
        'CreativeWork',
      )
      await expect(page.locator('.credit').first()).toContainText(credit)
      for (const link of await page.locator('.credit a').all()) {
        await expect(link).toHaveAttribute('rel', 'noopener')
        expect(await link.getAttribute('href')).toMatch(/^https:/)
      }
    })

    test('leads on to the next project', async ({ page }) => {
      await page.goto(`/work/${slug}`)
      const row = page.locator('.menu__row--next')
      await expect(row).toHaveAttribute('href', next)
      await row.click()
      await expect(page).toHaveURL(new RegExp(`${next}$`))
    })

    test('reads fully without JavaScript', async ({ browser }) => {
      const context = await browser.newContext({ javaScriptEnabled: false })
      const page = await context.newPage()
      await page.goto(`/work/${slug}`)
      for (const section of await page.locator('[data-scene]').all()) {
        await expect(section).toBeVisible()
        const box = (await section.boundingBox())!
        expect(box.height).toBeGreaterThan(100)
      }
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBeLessThanOrEqual(1280)
      await context.close()
    })
  })
}

test('the Blender page names every source of its frames and ships silent videos', async ({
  page,
  request,
}) => {
  await page.goto('/work/blender-product-video')
  await expect(page.locator('.frame')).toHaveCount(12)
  await expect(
    page.locator('.credit a[href*="commons.wikimedia.org"]').first(),
  ).toBeVisible()
  await expect(
    page.locator('.credit', { hasText: 'CC BY-SA 4.0' }).first(),
  ).toBeVisible()
  for (const video of await page.locator('.clip video').all()) {
    await expect(video).toHaveJSProperty('muted', true)
    const src = await video.locator('source').getAttribute('src')
    const body = await (await request.get(src!)).body()
    expect(body.includes('soun'), src!).toBe(false)
  }
})

for (const [film, brands] of [
  ['eclipse', 'Swatch or OMEGA'],
  ['blue-lagoon', 'Swatch or Blancpain'],
]) {
  test(`the Blender page says the ${film} film is unofficial, right beside it`, async ({
    page,
  }) => {
    await page.goto('/work/blender-product-video')
    const block = page.locator('.feature', {
      has: page.locator(`source[src*="${film}"]`),
    })
    await expect(
      block.getByText('Unofficial concept film', { exact: true }),
    ).toBeVisible()
    await expect(
      block.getByText(`not made for, or endorsed by, ${brands}`),
    ).toBeVisible()
  })
}

test('the Blender page asks for no video until one is near', async ({
  page,
}) => {
  const asked: string[] = []
  page.on('request', (r) => {
    if (r.url().endsWith('.mp4')) asked.push(r.url())
  })
  await page.goto('/work/blender-product-video')
  await page.waitForLoadState('networkidle')
  expect(asked).toEqual([])
  await page.locator('.feature video').first().scrollIntoViewIfNeeded()
  await expect.poll(() => asked.length).toBeGreaterThan(0)
})

test('the Blender page plays no video by itself with reduced motion, only from its button', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/work/blender-product-video')
  const clips = await page.locator('.clip').all()
  expect(clips).toHaveLength(5)
  for (const clip of clips) {
    await clip.locator('video').scrollIntoViewIfNeeded()
    await page.waitForTimeout(300)
    await expect(clip.locator('video')).toHaveJSProperty('paused', true)
  }
  const last = clips[4]
  await last.getByRole('button', { name: 'Play the clip' }).click()
  await expect(last.locator('video')).toHaveJSProperty('paused', false)
})

test('the mouse page waits to load the 3D shell until it is near, then draws it', async ({
  page,
}) => {
  const loaded: string[] = []
  page.on('request', (r) => {
    if (/three|\.bin$/.test(r.url())) loaded.push(r.url())
  })
  await page.goto('/work/mouse-shell')
  await page.waitForLoadState('networkidle')
  expect(loaded).toEqual([])
  await page.locator('[data-shell]').scrollIntoViewIfNeeded()
  await expect(page.locator('[data-shell]')).toHaveClass(/is-live/, {
    timeout: 15_000,
  })
  await page.locator('.wipe__range').fill('80')
  await expect(page.locator('[data-shell]')).toHaveCSS('--cut', '80')
  expect(loaded.length).toBe(3)
})

test('the mouse page stays whole in a browser with no 3D', async ({
  browser,
}) => {
  const context = await browser.newContext()
  const page = await context.newPage()
  await page.addInitScript(() => {
    HTMLCanvasElement.prototype.getContext = () => null
  })
  const loaded: string[] = []
  page.on('request', (r) => {
    if (/three|\.bin$/.test(r.url())) loaded.push(r.url())
  })
  await page.goto('/work/mouse-shell')
  await page.locator('[data-shell]').scrollIntoViewIfNeeded()
  await page.waitForTimeout(800)
  await expect(page.locator('.shell__still img')).toBeVisible()
  await expect(page.locator('.wipe')).toBeHidden()
  expect(loaded).toEqual([])
  await context.close()
})

test.describe('gallery cards 09 to 13', () => {
  test.use({ viewport: { width: 1440, height: 900 } })

  test('count to thirteen and name their credits', async ({ page }) => {
    await page.goto('/')
    await expect(page.locator('html')).toHaveClass(/is-live/)
    await expect(page.locator('.card')).toHaveCount(13)
    await expect(page.locator('[data-track-total]')).toHaveText('13')
    await expect(page.locator('.card--i .card__pop-li').last()).toContainText(
      'Santeri Viinamäki',
    )
    await expect(page.locator('.card--j .card__pop-li').last()).toContainText(
      'Penn15',
    )
  })

  test('load nothing for cards 09 to 13 before the visitor scrolls near them', async ({
    page,
  }) => {
    const loaded: string[] = []
    page.on('request', (r) => {
      if (
        /(mouse-shell|blender-product-video|switch-audit-tool|prop-firm-research|cannon-critters)(-phone)?\.webp/.test(
          r.url(),
        )
      )
        loaded.push(r.url())
    })
    await page.goto('/')
    await expect(page.locator('html')).toHaveClass(/is-live/)
    await page.waitForLoadState('networkidle')
    expect(loaded).toEqual([])
    await page.evaluate(() => {
      const run = document.querySelector('.work-run')!
      const { top, height } = run.getBoundingClientRect()
      scrollTo(0, scrollY + top + (6 / 12) * (height - innerHeight))
    })
    await expect.poll(() => loaded.length).toBe(5)
  })

  async function lateCardsWait(page: Page) {
    const loaded: string[] = []
    page.on('request', (r) => {
      if (
        /(mouse-shell|blender-product-video|switch-audit-tool|prop-firm-research|cannon-critters)(-phone)?\.webp/.test(
          r.url(),
        )
      )
        loaded.push(r.url())
    })
    await page.goto('/')
    await page.waitForLoadState('networkidle')
    await expect(page.locator('.card--i img')).toHaveAttribute(
      'src',
      /blender-product-video-tiny\.webp/,
    )
    expect(loaded).toEqual([])
    await page.locator('.card--i').scrollIntoViewIfNeeded()
    await expect.poll(() => loaded.length).toBe(5)
  }

  test.describe('reduced motion', () => {
    test.use({ reducedMotion: 'reduce' })
    test('full-size pictures for 09 to 13 load only after they scroll into view', async ({
      page,
    }) => {
      await lateCardsWait(page)
    })
  })

  test('no 3D: full-size pictures for 09 to 13 load only after they scroll into view', async ({
    baseURL,
  }) => {
    const browser = await chromium.launch({ args: ['--disable-3d-apis'] })
    const page = await (await browser.newContext({ baseURL })).newPage()
    await lateCardsWait(page)
    await browser.close()
  })
})
