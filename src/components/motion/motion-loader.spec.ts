import { expect, test, type Page } from '@playwright/test'
import projectConfig from '../../../playwright.config'

// Run against the built app: playwright test -c src/components/motion motion-loader.spec.ts
test.use({
  baseURL: process.env.PLAYWRIGHT_TEST_BASE_URL ?? projectConfig.use?.baseURL,
  viewport: { width: 1440, height: 900 },
})

const includesGSAP = (script: string) =>
  script.includes('ScrollTrigger') &&
  script.includes('registerPlugin') &&
  script.includes('lagSmoothing')

async function holdIdle(page: Page) {
  await page.addInitScript(() => {
    const requestIdle = window.requestIdleCallback.bind(window)
    const cancelIdle = window.cancelIdleCallback.bind(window)
    const pending = new Map<number, IdleRequestCallback>()
    let id = 0
    window.requestIdleCallback = (callback) => {
      pending.set(--id, callback)
      return id
    }
    window.cancelIdleCallback = (handle) => {
      if (!pending.delete(handle) && handle >= 0) cancelIdle(handle)
    }
    window.addEventListener(
      'release-idle',
      () => {
        window.requestIdleCallback = requestIdle
        for (const callback of pending.values()) {
          callback({ didTimeout: false, timeRemaining: () => 50 })
        }
        pending.clear()
      },
      { once: true },
    )
  })
}

const releaseIdle = (page: Page) =>
  page.evaluate(() => window.dispatchEvent(new Event('release-idle')))

test('the initial home scripts exclude GSAP and home stays readable before idle', async ({
  page,
  request,
}) => {
  const response = await request.get('/')
  const html = await response.text()
  const urls = Array.from(
    html.matchAll(/<script\b[^>]*\bsrc="([^"]+\.js)"[^>]*>/g),
    ([, url]) => url,
  )
  expect(urls.length).toBeGreaterThan(0)
  const scripts = await Promise.all(urls.map((url) => request.get(url)))
  for (const script of scripts) {
    expect(script.ok()).toBe(true)
    expect(includesGSAP(await script.text()), script.url()).toBe(false)
  }

  await holdIdle(page)
  await page.goto('/?skip')
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await expect(page.locator('[data-hero-now]')).toHaveCSS('opacity', '1')
  await expect(page.locator('.home-trace')).toBeHidden()
  await expect(page.locator('html')).not.toHaveClass(/\blenis\b/)

  await releaseIdle(page)
  await expect(page.locator('.home-trace')).toBeVisible()
})

test('hero remains opaque as motion loads and the board preview is decorative', async ({
  page,
}) => {
  await holdIdle(page)
  await page.goto('/?skip')
  const hero = page.getByRole('heading', { level: 1 })
  const captureHero = hero.evaluate((heading) => {
    const glyphs = Array.from(heading.querySelectorAll('[data-hero-letter]'))
    return new Promise<{ lowestOpacity: number; moved: boolean }>((resolve) => {
      let lowestOpacity = 1
      let moved = false
      const observer = new MutationObserver(() => {
        const headingOpacity = Number(getComputedStyle(heading).opacity)
        for (const glyph of glyphs) {
          const style = getComputedStyle(glyph)
          lowestOpacity = Math.min(
            lowestOpacity,
            headingOpacity * Number(style.opacity),
          )
          moved ||= style.transform !== 'none'
        }
      })
      observer.observe(heading, {
        subtree: true,
        attributes: true,
        attributeFilter: ['style'],
      })
      window.addEventListener(
        'finish-hero-sample',
        () => {
          observer.disconnect()
          resolve({ lowestOpacity, moved })
        },
        { once: true },
      )
      window.dispatchEvent(new Event('release-idle'))
    })
  })
  await expect(page.locator('.home-trace')).toBeVisible()
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await expect(page.locator('.home-trace')).toBeHidden()
  await page.evaluate(() =>
    window.dispatchEvent(new Event('finish-hero-sample')),
  )
  expect(await captureHero).toEqual({ lowestOpacity: 1, moved: true })
  await expect(hero).toHaveCSS('opacity', '1')
  await expect(hero.locator('[data-hero-letter]').first()).toHaveCSS(
    'transform',
    'none',
  )

  const preview = page.locator('#work figure.home-media')
  const project = page.locator('#work .home-work-link').nth(1)
  await project.focus()
  await expect(preview).toBeVisible()
  await expect(preview).toHaveAttribute('aria-hidden', 'true')
  await expect(preview).toHaveAttribute('inert', '')
  await expect(preview.locator('figcaption')).toHaveText(
    await project.getByRole('heading').innerText(),
  )
})

test('leaving home while the GSAP chunk is loading skips home animation setup', async ({
  page,
}) => {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  const pending = Promise.withResolvers<string>()
  const resume = Promise.withResolvers<void>()
  await holdIdle(page)
  await page.route('**/_next/static/chunks/*.js', async (route) => {
    const response = await route.fetch()
    if (includesGSAP(await response.text())) {
      pending.resolve(route.request().url())
      await resume.promise
    }
    await route.fulfill({ response })
  })

  try {
    await page.goto('/?skip')
    await releaseIdle(page)
    const chunkUrl = await pending.promise
    await page.locator('#work .home-work-link').first().click()
    await expect(page).toHaveURL(/\/work\/coding-survival$/)
    const loaded = page.waitForResponse(chunkUrl)
    resume.resolve()
    await loaded
    await page.waitForFunction(() => 'gsapVersions' in window)
    await expect(page.locator('html')).not.toHaveClass(/\blenis\b/)
    expect(errors).toEqual([])
  } finally {
    resume.resolve()
  }
})
